import { describe, expect, it } from "vitest";
import { browserName, buildReport, type DiagInfo, entryScriptOf, scrub } from "./report";

const base: DiagInfo = {
  version: "a1b2c3d",
  builtAt: "2026-12-14",
  mode: "server",
  server: { ok: true, label: "내 서버에 연결됨" },
  online: true,
  device: { platform: "android", browser: "Chrome" },
  standalone: true,
  screen: { w: 412, h: 915 },
  push: "granted",
  ai: { provider: "claude", model: "claude-sonnet", keys: { claude: true, gemini: false } },
  counts: { phones: 2, pairs: 3, characters: 2, personas: 1 },
  backupDays: 4,
  lastError: null,
  now: new Date(2026, 11, 14, 12, 5).getTime(),
};

describe("scrub", () => {
  it("회사 키 모양을 가린다", () => {
    expect(scrub("키 sk-ant-api03-abcDEF_123-xyz 틀림")).toBe("키 [가림] 틀림");
    expect(scrub("AIzaSyA1234567890abcdefghijklmn")).toBe("[가림]");
  });
  it("Bearer 토큰과 주소의 key= 값을 가린다", () => {
    expect(scrub("Authorization: Bearer abc.def-ghi")).toBe("Authorization: Bearer [가림]");
    expect(scrub("https://x.dev/v1?key=SECRET1&alt=sse")).toBe(
      "https://x.dev/v1?key=[가림]&alt=sse",
    );
  });
  it("길게 이어진 무작위 글자를 가린다", () => {
    expect(scrub(`토큰 ${"a1".repeat(20)} 끝`)).toBe("토큰 [가림] 끝");
  });
  it("평범한 글은 그대로", () => {
    expect(scrub("서버에 연결하지 못했어요 (offline)")).toBe("서버에 연결하지 못했어요 (offline)");
  });
});

describe("buildReport", () => {
  it("버전·연결 상태·마지막 오류를 담는다", () => {
    const text = buildReport({
      ...base,
      lastError: { at: base.now, where: "답장", message: "key" },
    });
    expect(text).toContain("버전: a1b2c3d (2026-12-14)");
    expect(text).toContain("서버: 내 서버에 연결됨");
    expect(text).toContain("키 claude 있음, gemini 없음");
    expect(text).toContain("마지막 오류: 2026-12-14 12:05 · 답장 · key");
    expect(text).toContain("홈 화면 앱");
  });
  it("오류에 키가 섞여 있어도 가린다", () => {
    const text = buildReport({
      ...base,
      lastError: { at: base.now, where: "화면", message: "failed sk-ant-api03-SECRETSECRET" },
    });
    expect(text).not.toContain("SECRET");
  });
  it("백업 안 함 · 오류 없음 · 바로 쓰기", () => {
    const text = buildReport({ ...base, mode: "quick", backupDays: null });
    expect(text).toContain("쓰는 방식: 바로 쓰기");
    expect(text).toContain("마지막 백업: 안 함");
    expect(text).toContain("마지막 오류: 없음");
  });
});

describe("browserName", () => {
  it("흔한 브라우저를 알아본다", () => {
    expect(browserName("Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36")).toBe(
      "Chrome",
    );
    expect(browserName("Mozilla/5.0 (iPhone) Version/18.0 Mobile/15E148 Safari/604.1")).toBe(
      "Safari",
    );
    expect(browserName("... SamsungBrowser/26.0 Chrome/122 Safari/537.36")).toBe("삼성 인터넷");
    expect(browserName("... KAKAOTALK 10.8.0")).toBe("카카오톡 안");
    expect(browserName("")).toBe("알 수 없음");
  });
});

describe("entryScriptOf", () => {
  it("빌드한 시작 스크립트 주소를 찾는다", () => {
    const html = `<head><script>var a</script><script type="module" crossorigin src="/assets/index-AbC123.js"></script></head>`;
    expect(entryScriptOf(html)).toBe("/assets/index-AbC123.js");
  });
  it("개발 화면·한 파일 빌드처럼 /assets/가 없으면 null", () => {
    expect(entryScriptOf(`<script type="module" src="/src/app/main.tsx"></script>`)).toBeNull();
    expect(entryScriptOf("<script>inline()</script>")).toBeNull();
  });
});
