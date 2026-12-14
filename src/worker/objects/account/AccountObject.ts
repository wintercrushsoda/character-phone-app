import { DurableObject } from "cloudflare:workers";
import type { ProviderId } from "@core/ai";
import { limitsOf } from "@core/budget";
import type { DeviceLabel } from "@core/devices";
import { type FirstTalkSettings, nextWakeAt, parseFirstTalkSettings } from "@core/initiative";
import type { RecordChange } from "@core/sync";
import { fromRecords } from "@core/sync";
import type { Env } from "@worker/env";
import {
  isPushEndpoint,
  makeVapidKeys,
  type PushMessage,
  type PushSubscriptionRecord,
  sendPush,
  type VapidKeys,
} from "@worker/push";
import { openSealed, randomToken } from "@worker/security";
import type { AiKeyRecord } from "./ai-keys";
import { askAi, runFirstTalk } from "./first-talk";
import { AccountService } from "./service";
import { allRecords, SqlRecordTable, SyncService } from "./sync";

/** 먼저 톡 설정을 두는 칸 (I-05) */
const FIRST_TALK_KEY = "firstTalk:settings";
/** 푸시 서명 열쇠와 기기별 구독 (I-06) */
const VAPID_KEY = "push:vapid";
const subKey = (deviceId: string) => `push:sub:${deviceId}`;

/** 지금 버전을 배포한 시각 (version_metadata). 없거나 읽지 못하면 undefined */
function deployedAt(env: Env): number | undefined {
  const at = Date.parse(env.CF_VERSION_METADATA?.timestamp ?? "");
  return Number.isNaN(at) ? undefined : at;
}

/**
 * 계정 저장소 (Durable Object). 계정마다 하나, 이 앱은 주인이 한 명이라 하나뿐이다.
 * 실제 일은 `AccountService`가 하고, 여기는 저장소와 이어 주기만 한다(테스트하기 쉽게).
 */
export class AccountObject extends DurableObject<Env> {
  private service = new AccountService(this.ctx.storage, {
    installPassword: () => this.env.INSTALL_PASSWORD,
    deployedAt: () => deployedAt(this.env),
    now: () => Date.now(),
  });
  /** 여러 기기 동기화 기록 (D-03). 웹소켓으로 연결된 기기에 바뀐 번호를 바로 알린다 */
  private table = new SqlRecordTable(this.ctx.storage);
  private sync = new SyncService(this.table);

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // 연결 유지용 "ping"에는 저장소를 깨우지 않고 바로 "pong"
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  /**
   * 웹소켓 연결만 받는다 (`/api/sync/live`). 로그인 확인은 서버 입구(routes)가 먼저 하고
   * 기기 번호를 X-Device-Id에 담아 넘긴다. 기기를 빼면 그 기기 연결을 닫는다.
   */
  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket")
      return new Response("websocket only", { status: 426 });
    const deviceId = request.headers.get("X-Device-Id") ?? "";
    const [client, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
    this.ctx.acceptWebSocket(server, [deviceId]);
    server.send(JSON.stringify({ seq: this.sync.seq() }));
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketClose(ws: WebSocket, code: number) {
    try {
      ws.close(code === 1005 ? 1000 : code);
    } catch {
      // 이미 닫힘
    }
  }

  private broadcast(seq: number) {
    const msg = JSON.stringify({ seq });
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(msg);
      } catch {
        // 끊긴 연결은 Cloudflare가 정리한다
      }
    }
  }

  async syncPush(changes: unknown) {
    const res = this.sync.push(changes);
    if (res.ok) {
      this.broadcast(res.seq);
      // 대화가 바뀌면 다음 먼저 톡 시각도 바뀐다
      await this.reschedule();
    }
    return res;
  }

  // ── 먼저 톡 (I-05) ─────────────────────────

  private async firstTalkSettings(): Promise<FirstTalkSettings | undefined> {
    // 예전에 저장한 값(한도 칸이 없음)도 같은 확인을 거쳐 기본 한도를 채운다
    return parseFirstTalkSettings(await this.ctx.storage.get(FIRST_TALK_KEY)) ?? undefined;
  }

  /** 서버에 맡겨 둔 하루 한도. 다른 기기에서 바꾼 값을 설정 화면이 읽어 간다 */
  async firstTalkLimits() {
    return (await this.firstTalkSettings())?.limits ?? null;
  }

  /** 화면이 보낸 AI 설정(키 빼고)과 시간대를 저장하고 알람을 다시 맞춘다 */
  async setFirstTalk(input: unknown): Promise<boolean> {
    const settings = parseFirstTalkSettings(input);
    if (!settings) return false;
    await this.ctx.storage.put(FIRST_TALK_KEY, settings);
    await this.reschedule();
    return true;
  }

  /** 다음 먼저 톡 시각에 알람을 맞춘다. 보낼 게 없으면 알람을 끈다 */
  private async reschedule() {
    const s = await this.firstTalkSettings();
    const at = s
      ? nextWakeAt(fromRecords(allRecords(this.table)), s.offsetMin, Date.now(), limitsOf(s.limits))
      : null;
    await this.setWake(at);
  }

  private async setWake(at: number | null) {
    if (at === null) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(Math.max(at, Date.now() + 1000));
  }

  // ── 푸시 알림 (I-06) ─────────────────────────

  private async vapid(): Promise<VapidKeys> {
    const saved = await this.ctx.storage.get<VapidKeys>(VAPID_KEY);
    if (saved) return saved;
    const made = await makeVapidKeys();
    await this.ctx.storage.put(VAPID_KEY, made);
    return made;
  }

  /** 기기가 구독할 때 쓰는 공개 열쇠 */
  async pushKey(): Promise<string> {
    return (await this.vapid()).publicKey;
  }

  /** 이 기기의 구독을 저장한다 (기기마다 하나, 새로 오면 덮어씀) */
  async putPushSub(deviceId: string, input: unknown, origin: string): Promise<boolean> {
    if (typeof input !== "object" || input === null) return false;
    const o = input as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
    const endpoint = typeof o.endpoint === "string" ? o.endpoint : "";
    const p256dh = typeof o.keys?.p256dh === "string" ? o.keys.p256dh : "";
    const auth = typeof o.keys?.auth === "string" ? o.keys.auth : "";
    const b64u = /^[A-Za-z0-9_-]{16,200}$/;
    if (endpoint.length > 1000 || !isPushEndpoint(endpoint)) return false;
    if (!b64u.test(p256dh) || !b64u.test(auth)) return false;
    const rec: PushSubscriptionRecord = { endpoint, p256dh, auth, origin, createdAt: Date.now() };
    await this.ctx.storage.put(subKey(deviceId), rec);
    return true;
  }

  async removePushSub(deviceId: string): Promise<void> {
    await this.ctx.storage.delete(subKey(deviceId));
  }

  /** 구독한 기기 모두에 알린다. 더 쓸 수 없는 구독은 지운다 */
  private async notifyAll(msg: PushMessage): Promise<void> {
    const subs = await this.ctx.storage.list<PushSubscriptionRecord>({ prefix: "push:sub:" });
    if (subs.size === 0) return;
    const keys = await this.vapid();
    for (const [key, sub] of subs) {
      const res = await sendPush(sub, msg, keys, Date.now());
      if (res === "gone") await this.ctx.storage.delete(key);
    }
  }

  /** 알람: 때가 된 페어에 먼저 톡을 보내고 다음 알람을 맞춘다 */
  async alarm() {
    const next = await runFirstTalk({
      settings: (await this.firstTalkSettings()) ?? null,
      records: () => allRecords(this.table),
      put: (changes: RecordChange[]) => {
        const res = this.sync.push(changes);
        if (res.ok) this.broadcast(res.seq);
      },
      openKey: async (p) => {
        const rec = await this.service.getAiKey(p);
        if (!rec) return null;
        return openSealed(rec.sealed, await this.service.sealKey(), this.env.INSTALL_PASSWORD);
      },
      ask: askAi,
      now: () => Date.now(),
      newId: () => randomToken(9).slice(0, 12),
      notify: (msg) => this.notifyAll(msg),
    });
    await this.setWake(next);
  }
  syncPull(since: number) {
    return this.sync.pull(since);
  }

  deviceFor(token: string | null) {
    return this.service.deviceFor(token);
  }
  session(token: string | null) {
    return this.service.session(token);
  }
  register(password: string, label: DeviceLabel) {
    return this.service.register(password, label);
  }
  setPassword(password: string, label: DeviceLabel) {
    return this.service.setPassword(password, label);
  }
  sealKey() {
    return this.service.sealKey();
  }
  listDevices(meId: string) {
    return this.service.listDevices(meId);
  }
  async removeDevice(meId: string, id: string) {
    const res = await this.service.removeDevice(meId, id);
    if (res.ok) {
      await this.removePushSub(id);
      for (const ws of this.ctx.getWebSockets(id)) {
        try {
          ws.close(4001, "removed");
        } catch {
          // 이미 닫힘
        }
      }
    }
    return res;
  }
  startJoin(meId: string) {
    return this.service.startJoin(meId);
  }
  joinStatus(meId: string, code: string) {
    return this.service.joinStatus(meId, code);
  }
  answerJoin(meId: string, code: string, allow: boolean) {
    return this.service.answerJoin(meId, code, allow);
  }
  requestJoin(code: string, label: DeviceLabel) {
    return this.service.requestJoin(code, label);
  }
  checkJoin(requestId: string, secret: string) {
    return this.service.checkJoin(requestId, secret);
  }
  getAiKey(p: ProviderId) {
    return this.service.getAiKey(p);
  }
  putAiKey(p: ProviderId, rec: AiKeyRecord) {
    return this.service.putAiKey(p, rec);
  }
  removeAiKey(p: ProviderId) {
    return this.service.removeAiKey(p);
  }
}
