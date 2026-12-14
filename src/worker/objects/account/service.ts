import type { ProviderId } from "@core/ai";
import {
  type ApiErrorCode,
  type DeviceKind,
  type DeviceLabel,
  type DeviceView,
  JOIN_CODE_LENGTH,
  JOIN_CODE_TTL_MS,
  type JoinRequestState,
  type JoinRequestView,
  type JoinStartView,
  type JoinStatusView,
  PASSWORD_MIN_LENGTH,
  type SessionView,
} from "@core/devices";
import {
  checkPassword,
  hashPassword,
  type PasswordHash,
  randomDigits,
  randomToken,
  sameSecret,
  sha256Hex,
} from "@worker/security";
import { type AiKeyRecord, AiKeyShelf } from "./ai-keys";
import type { KeyValueStore } from "./store";

/** 설치 비밀번호는 10분에 5번까지만 틀릴 수 있다 */
const PASSWORD_MAX_FAILS = 5;
/** 없는 연결 숫자는 10분에 10번까지만 넣어 볼 수 있다 */
const JOIN_MAX_FAILS = 10;
const LIMIT_WINDOW_MS = 10 * 60 * 1000;
/** 마지막 접속 시각은 10분에 한 번만 고쳐 쓴다 (저장 횟수 아끼기) */
const SEEN_EVERY_MS = 10 * 60 * 1000;
/** 허락된 새 기기가 결과를 받아 갈 수 있는 시간 */
const PICKUP_MS = 5 * 60 * 1000;
/** 배포한 뒤 첫 화면에서 비밀번호를 정할 수 있는 시간 */
export const SETUP_WINDOW_MS = 30 * 60 * 1000;

interface DeviceRecord {
  id: string;
  name: string;
  kind: DeviceKind;
  tokenHash: string;
  createdAt: number;
  lastSeenAt: number;
}

interface JoinRecord {
  code: string;
  ownerId: string;
  expiresAt: number;
  request: {
    id: string;
    secretHash: string;
    name: string;
    kind: DeviceKind;
    state: Exclude<JoinRequestState, "expired">;
    /** 허락됐을 때 새 기기에 한 번만 넘겨줄 토큰. 넘겨주면 기록째 지운다. */
    token?: string;
    answeredAt?: number;
  } | null;
}

interface Limit {
  count: number;
  since: number;
}

export type Fail = { ok: false; error: ApiErrorCode; retryAfter?: number };
export type Result<T> = ({ ok: true } & T) | Fail;

const fail = (error: ApiErrorCode, retryAfter?: number): Fail =>
  retryAfter === undefined ? { ok: false, error } : { ok: false, error, retryAfter };

const K = {
  device: (id: string) => `device:${id}`,
  token: (hash: string) => `token:${hash}`,
  join: (code: string) => `join:${code}`,
  joinBy: (deviceId: string) => `joinby:${deviceId}`,
  joinReq: (requestId: string) => `joinreq:${requestId}`,
  limit: (name: string) => `limit:${name}`,
  /** 앱에서 정한 설치 비밀번호 (해시만) */
  password: "setup:password",
  /** AI 키를 잠그는 열쇠. 서버가 무작위로 만들어 이 저장소에만 둔다 */
  sealKey: "setup:seal-key",
};

export interface AccountOptions {
  /** 대시보드에 넣은 설치 비밀번호. 있으면 앱에서 정한 값보다 먼저 쓴다. */
  installPassword: () => string | undefined;
  /** 지금 돌아가는 버전을 배포한 시각. 모르면 undefined (그러면 앱에서 정하기는 닫힌다) */
  deployedAt: () => number | undefined;
  now: () => number;
}

/**
 * 계정 저장소 하나의 일: 기기 등록, 기기 목록, 새 기기 연결.
 * Durable Object 안에서 돌아서 요청이 한 번에 하나씩만 처리된다(동시에 고쳐 쓰는 문제 없음).
 */
export class AccountService {
  constructor(
    private store: KeyValueStore,
    private opts: AccountOptions,
  ) {
    this.aiKeys = new AiKeyShelf(store);
  }

  /** AI 키 칸 (A-08). 잠근 모양만 보관한다 */
  private aiKeys: AiKeyShelf;

  getAiKey(p: ProviderId): Promise<AiKeyRecord | undefined> {
    return this.aiKeys.get(p);
  }
  putAiKey(p: ProviderId, rec: AiKeyRecord): Promise<void> {
    return this.aiKeys.put(p, rec);
  }
  removeAiKey(p: ProviderId): Promise<void> {
    return this.aiKeys.remove(p);
  }

  private view(d: DeviceRecord, meId: string | null): DeviceView {
    return {
      id: d.id,
      name: d.name,
      kind: d.kind,
      createdAt: d.createdAt,
      lastSeenAt: d.lastSeenAt,
      me: d.id === meId,
    };
  }

  private async devices(): Promise<DeviceRecord[]> {
    const map = await this.store.list<DeviceRecord>({ prefix: "device:" });
    return [...map.values()].sort((a, b) => a.createdAt - b.createdAt);
  }

  /** 새 기기를 만들고 토큰(원래 값)을 돌려준다. 저장은 해시로만. */
  private async addDevice(label: DeviceLabel): Promise<{ device: DeviceRecord; token: string }> {
    const token = randomToken();
    const tokenHash = await sha256Hex(token);
    const now = this.opts.now();
    const device: DeviceRecord = {
      id: randomToken(9),
      name: label.name,
      kind: label.kind,
      tokenHash,
      createdAt: now,
      lastSeenAt: now,
    };
    await this.store.put(K.device(device.id), device);
    await this.store.put(K.token(tokenHash), device.id);
    return { device, token };
  }

  /** 정해진 시간 안에 너무 많이 틀렸으면 남은 초를 돌려준다 */
  private async blocked(name: string, max: number): Promise<number | null> {
    const limit = await this.store.get<Limit>(K.limit(name));
    if (!limit) return null;
    const left = limit.since + LIMIT_WINDOW_MS - this.opts.now();
    if (left <= 0) return null;
    return limit.count >= max ? Math.ceil(left / 1000) : null;
  }

  private async countFail(name: string): Promise<void> {
    const now = this.opts.now();
    const limit = await this.store.get<Limit>(K.limit(name));
    const fresh = !limit || limit.since + LIMIT_WINDOW_MS <= now;
    await this.store.put(
      K.limit(name),
      fresh ? { count: 1, since: now } : { ...limit, count: limit.count + 1 },
    );
  }

  // ── 기기 확인 ─────────────────────────────────────────

  /** 쿠키의 토큰으로 기기를 찾는다. 찾으면 마지막 접속 시각을 (가끔) 고친다. */
  async deviceFor(token: string | null): Promise<DeviceView | null> {
    if (!token) return null;
    const id = await this.store.get<string>(K.token(await sha256Hex(token)));
    const device = id ? await this.store.get<DeviceRecord>(K.device(id)) : undefined;
    if (!device) return null;
    const now = this.opts.now();
    if (now - device.lastSeenAt >= SEEN_EVERY_MS) {
      device.lastSeenAt = now;
      await this.store.put(K.device(device.id), device);
    }
    return this.view(device, device.id);
  }

  async session(token: string | null): Promise<SessionView> {
    const device = await this.deviceFor(token);
    const passwordSet = await this.hasPassword();
    return {
      device,
      deviceCount: (await this.devices()).length,
      passwordSet,
      setupOpenUntil: passwordSet ? null : this.setupOpenUntil(),
    };
  }

  // ── 설치 비밀번호 ─────────────────────────────────────

  private async hasPassword(): Promise<boolean> {
    if (this.opts.installPassword()) return true;
    return Boolean(await this.store.get<PasswordHash>(K.password));
  }

  /** 배포한 지 30분이 안 됐으면 그 끝 시각, 아니면 null */
  private setupOpenUntil(): number | null {
    const at = this.opts.deployedAt();
    if (at === undefined) return null;
    const until = at + SETUP_WINDOW_MS;
    return this.opts.now() < until ? until : null;
  }

  /** 넣은 비밀번호가 맞는지. 대시보드 값이 있으면 그것만 본다 */
  private async passwordMatches(password: string): Promise<boolean> {
    const env = this.opts.installPassword();
    if (env) return sameSecret(password, env);
    const saved = await this.store.get<PasswordHash>(K.password);
    return saved ? checkPassword(password, saved) : false;
  }

  /**
   * 첫 화면에서 설치 비밀번호를 정하고 이 기기를 등록한다.
   * 비밀번호가 아직 없고, 배포한 지 30분 안일 때만 된다. 한 번 정하면 다시 정할 수 없다
   * (바꾸려면 대시보드에 INSTALL_PASSWORD를 넣는다. 그 값이 앞선다).
   */
  async setPassword(
    password: string,
    label: DeviceLabel,
  ): Promise<Result<{ token: string; device: DeviceView }>> {
    if (await this.hasPassword()) return fail("password-already-set");
    if (this.setupOpenUntil() === null) return fail("setup-closed");
    if (password.length < PASSWORD_MIN_LENGTH) return fail("password-too-short");
    await this.store.put(K.password, await hashPassword(password));
    const { device, token } = await this.addDevice(label);
    return { ok: true, token, device: this.view(device, device.id) };
  }

  /**
   * AI 키를 잠그는 열쇠. 처음 부를 때 만들어 둔다.
   * 비밀번호와 따로라서, 비밀번호를 바꿔도 AI 키를 다시 넣을 필요가 없다.
   */
  async sealKey(): Promise<string> {
    const saved = await this.store.get<string>(K.sealKey);
    if (saved) return saved;
    const made = randomToken(32);
    await this.store.put(K.sealKey, made);
    return made;
  }

  // ── 설치 비밀번호로 등록 (E1) ─────────────────────────

  /**
   * 설치 비밀번호가 맞으면 이 기기를 등록한다.
   * 첫 기기만이 아니라 언제든 된다: 기기를 모두 잃어버렸을 때 다시 들어오는 길이기도 하다.
   */
  async register(
    password: string,
    label: DeviceLabel,
  ): Promise<Result<{ token: string; device: DeviceView }>> {
    if (!(await this.hasPassword())) return fail("password-not-set");
    const wait = await this.blocked("password", PASSWORD_MAX_FAILS);
    if (wait !== null) return fail("too-many-tries", wait);
    if (!(await this.passwordMatches(password))) {
      await this.countFail("password");
      const after = await this.blocked("password", PASSWORD_MAX_FAILS);
      return after === null ? fail("wrong-password") : fail("too-many-tries", after);
    }
    await this.store.delete(K.limit("password"));
    const { device, token } = await this.addDevice(label);
    return { ok: true, token, device: this.view(device, device.id) };
  }

  // ── 기기 목록 (E4) ────────────────────────────────────

  async listDevices(meId: string): Promise<DeviceView[]> {
    return (await this.devices()).map((d) => this.view(d, meId));
  }

  async removeDevice(meId: string, id: string): Promise<Result<object>> {
    if (id === meId) return fail("is-self");
    const device = await this.store.get<DeviceRecord>(K.device(id));
    if (!device) return fail("not-found");
    await this.store.delete(K.token(device.tokenHash));
    await this.store.delete(K.device(id));
    return { ok: true };
  }

  // ── 새 기기 연결: 원래 기기 쪽 (E4) ───────────────────

  /** 연결 숫자를 새로 만든다. 이 기기가 전에 만든 숫자는 없앤다. */
  async startJoin(meId: string): Promise<JoinStartView> {
    const old = await this.store.get<string>(K.joinBy(meId));
    if (old) await this.dropJoin(old);
    let code = randomDigits(JOIN_CODE_LENGTH);
    while (await this.store.get(K.join(code))) code = randomDigits(JOIN_CODE_LENGTH);
    const expiresAt = this.opts.now() + JOIN_CODE_TTL_MS;
    await this.store.put<JoinRecord>(K.join(code), {
      code,
      ownerId: meId,
      expiresAt,
      request: null,
    });
    await this.store.put(K.joinBy(meId), code);
    return { code, expiresAt };
  }

  private async dropJoin(code: string): Promise<void> {
    const join = await this.store.get<JoinRecord>(K.join(code));
    if (!join) return;
    if (join.request) await this.store.delete(K.joinReq(join.request.id));
    await this.store.delete(K.joinBy(join.ownerId));
    await this.store.delete(K.join(code));
  }

  /** 숫자를 찾는다. 시간이 지났으면 지우고 없는 것으로 본다(허락된 것은 받아 갈 시간을 조금 더 준다). */
  private async liveJoin(code: string): Promise<JoinRecord | "expired" | null> {
    const join = await this.store.get<JoinRecord>(K.join(code));
    if (!join) return null;
    const until =
      join.request?.state === "approved"
        ? (join.request.answeredAt ?? 0) + PICKUP_MS
        : join.expiresAt;
    if (this.opts.now() > until) {
      await this.dropJoin(code);
      return "expired";
    }
    return join;
  }

  async joinStatus(meId: string, code: string): Promise<Result<JoinStatusView>> {
    const join = await this.liveJoin(code);
    if (join === "expired") return { ok: true, state: "expired", requester: null, expiresAt: 0 };
    if (!join || join.ownerId !== meId) return fail("not-found");
    const r = join.request;
    return {
      ok: true,
      state: !r ? "waiting" : r.state === "pending" ? "requested" : "done",
      requester: r ? { name: r.name, kind: r.kind } : null,
      expiresAt: join.expiresAt,
    };
  }

  /** 새 기기의 요청을 허락하거나 거절한다. 허락하면 그 자리에서 기기를 만든다. */
  async answerJoin(
    meId: string,
    code: string,
    allow: boolean,
  ): Promise<Result<{ device: DeviceView | null }>> {
    const join = await this.liveJoin(code);
    if (join === "expired") return fail("code-expired");
    if (!join || join.ownerId !== meId || !join.request || join.request.state !== "pending")
      return fail("not-found");
    const r = join.request;
    r.answeredAt = this.opts.now();
    if (!allow) {
      r.state = "denied";
      await this.store.put(K.join(code), join);
      return { ok: true, device: null };
    }
    const { device, token } = await this.addDevice({ name: r.name, kind: r.kind });
    r.state = "approved";
    r.token = token;
    await this.store.put(K.join(code), join);
    await this.store.delete(K.joinBy(meId));
    return { ok: true, device: this.view(device, meId) };
  }

  // ── 새 기기 연결: 새 기기 쪽 (E5) ─────────────────────

  async requestJoin(code: string, label: DeviceLabel): Promise<Result<JoinRequestView>> {
    const wait = await this.blocked("join", JOIN_MAX_FAILS);
    if (wait !== null) return fail("too-many-tries", wait);
    const join = await this.liveJoin(code);
    if (join === "expired") return fail("code-expired");
    if (!join) {
      await this.countFail("join");
      return fail("wrong-code");
    }
    if (join.request) return fail("code-busy");
    const requestId = randomToken(12);
    const secret = randomToken();
    join.request = {
      id: requestId,
      secretHash: await sha256Hex(secret),
      name: label.name,
      kind: label.kind,
      state: "pending",
    };
    await this.store.put(K.join(code), join);
    await this.store.put(K.joinReq(requestId), code);
    return { ok: true, requestId, secret };
  }

  /**
   * 새 기기가 결과를 물어본다. 허락됐으면 토큰을 한 번만 돌려주고 기록을 지운다.
   * 비밀값(secret)이 맞아야 답한다: 요청 번호만 엿본 다른 기기는 토큰을 받을 수 없다.
   */
  async checkJoin(
    requestId: string,
    secret: string,
  ): Promise<Result<{ state: JoinRequestState; token?: string }>> {
    const code = await this.store.get<string>(K.joinReq(requestId));
    if (!code) return { ok: true, state: "expired" };
    const join = await this.liveJoin(code);
    if (join === "expired" || !join?.request) return { ok: true, state: "expired" };
    const r = join.request;
    if (!(await sameSecret(await sha256Hex(secret), r.secretHash))) return fail("not-found");
    if (r.state === "approved" && r.token) {
      const token = r.token;
      await this.dropJoin(code);
      return { ok: true, state: "approved", token };
    }
    if (r.state === "denied") {
      await this.dropJoin(code);
      return { ok: true, state: "denied" };
    }
    return { ok: true, state: "pending" };
  }
}
