import { createSampleData } from "@core/sample";
import { describe, expect, it } from "vitest";
import {
  BACKUP_APP,
  type BackupPhoto,
  backupFileName,
  isBackupDue,
  makeBackup,
  parseBackup,
  snoozeUntil,
  summarize,
} from "./index";

const NOW = new Date(2026, 11, 14, 10).getTime();
const DAY = 24 * 60 * 60 * 1000;
let n = 0;
const sample = () => createSampleData(NOW, () => `id${n++}`);
const IMG = "data:image/jpeg;base64,AAAA";

function photo(owner: string, id: string, extra: Partial<BackupPhoto> = {}): BackupPhoto {
  return { owner, id, addedAt: NOW, width: 10, height: 10, full: IMG, thumb: IMG, ...extra };
}

describe("백업 만들기·읽기", () => {
  it("만든 파일을 그대로 다시 읽는다", () => {
    const data = sample();
    const phoneId = data.phones[0]?.id ?? "";
    const file = makeBackup(data, [photo(phoneId, "p1"), photo("common", "c1")], NOW, "local");
    const back = parseBackup(JSON.stringify(file));
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.file.data).toEqual(data);
    expect(back.file.photos).toHaveLength(2);
  });

  it("먼저 톡 표시(initiative) 같은 선택 칸도 그대로 지킨다", () => {
    const data = sample();
    data.messages = data.messages.map((m, i) => (i === 0 ? { ...m, initiative: true } : m));
    const back = parseBackup(JSON.stringify(makeBackup(data, [], NOW, "local")));
    if (!back.ok) throw new Error(back.reason);
    expect(back.file.data.messages[0]?.initiative).toBe(true);
  });

  it("없는 폰의 사진은 담지 않는다", () => {
    const file = makeBackup(sample(), [photo("gone", "p1")], NOW, "remote");
    expect(file.photos).toHaveLength(0);
  });

  it("다른 파일·망가진 파일·새 버전 파일을 알아본다", () => {
    expect(parseBackup("hello")).toEqual({ ok: false, reason: "not-json" });
    expect(parseBackup("{}")).toEqual({ ok: false, reason: "not-backup" });
    expect(parseBackup(JSON.stringify({ app: BACKUP_APP, version: 99 }))).toEqual({
      ok: false,
      reason: "too-new",
    });
    expect(parseBackup(JSON.stringify({ app: BACKUP_APP, version: 1, data: {} }))).toEqual({
      ok: false,
      reason: "broken",
    });
  });

  it("규칙에 안 맞는 ID·주인 없는 줄·이상한 사진은 뺀다", () => {
    const data = sample();
    const room = data.rooms[0];
    if (!room) throw new Error("sample has no room");
    const file = makeBackup(data, [], NOW, "local");
    const bad = {
      ...file,
      data: {
        ...file.data,
        characters: [...file.data.characters, { id: "../x", name: "x" }],
        rooms: [...file.data.rooms, { ...room, id: "orphan", pairId: "nobody" }],
        messages: [
          ...file.data.messages,
          { ...file.data.messages[0], id: "m-orphan", roomId: "orphan" },
        ],
      },
      photos: [
        photo("common", "ok"),
        photo("common", "js", { thumb: "javascript:alert(1)" }),
        photo("common", "svg", { full: "data:image/svg+xml;base64,AAAA" }),
      ],
    };
    const back = parseBackup(JSON.stringify(bad));
    if (!back.ok) throw new Error(back.reason);
    expect(back.file.data).toEqual(data);
    expect(back.file.photos.map((p) => p.id)).toEqual(["ok"]);
  });

  it("요약은 지운 메시지를 세지 않는다", () => {
    const data = sample();
    const s = summarize(makeBackup(data, [], NOW, "local"));
    expect(s.phones).toBe(data.phones.length);
    expect(s.messages).toBe(data.messages.filter((m) => !m.deleted).length);
  });

  it("파일 이름에 날짜를 붙인다", () => {
    expect(backupFileName(NOW)).toBe("character-phone-2026-12-14.cpbackup.json");
  });
});

describe("백업 알림 때", () => {
  it("① 바로 쓰기는 7일, ② 내 서버는 30일 지나면 알린다", () => {
    const base = { now: NOW, since: NOW - 100 * DAY };
    expect(isBackupDue({ ...base, mode: "local", lastBackupAt: NOW - 6 * DAY })).toBe(false);
    expect(isBackupDue({ ...base, mode: "local", lastBackupAt: NOW - 7 * DAY })).toBe(true);
    expect(isBackupDue({ ...base, mode: "remote", lastBackupAt: NOW - 29 * DAY })).toBe(false);
    expect(isBackupDue({ ...base, mode: "remote", lastBackupAt: NOW - 30 * DAY })).toBe(true);
  });

  it("'나중에'는 내 서버 7일, 바로 쓰기 하루 뒤 다시 알린다", () => {
    expect(snoozeUntil(NOW, "remote")).toBe(NOW + 7 * DAY);
    expect(snoozeUntil(NOW, "local")).toBe(NOW + DAY);
  });

  it("한 번도 안 했으면 처음 쓴 날부터 세고, '나중에' 동안은 조용하다", () => {
    expect(isBackupDue({ mode: "local", now: NOW, lastBackupAt: null, since: NOW - DAY })).toBe(
      false,
    );
    expect(
      isBackupDue({
        mode: "local",
        now: NOW,
        lastBackupAt: null,
        since: NOW - 10 * DAY,
        snoozedUntil: NOW + DAY,
      }),
    ).toBe(false);
  });
});
