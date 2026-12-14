import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { chooseBackupFile, exportBackupFile } from "./backup";
import { seedThreePhones } from "./seed";

/** playwright.config.ts에서 시험 서버에 넣는 비밀번호와 같다 */
const PASSWORD = "e2e-install-password";
const ORIGIN = "http://localhost:4173";

/** 이 브라우저를 기기로 등록한다 (쿠키가 브라우저에 남는다). 등록 전이면 설치 비밀번호 화면이 뜬다 */
async function registerThisBrowser(page: Page) {
  const reg = await page.request.post("/api/setup/register", {
    headers: { Origin: ORIGIN },
    data: { password: PASSWORD },
  });
  expect(reg.ok()).toBe(true);
}

test("② 내 서버: 서버가 응답한다", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(await res.json()).toEqual({ ok: true });
});

test("② 내 서버: 폰 관리 화면에서 폰을 열면 /p/<폰ID>/ 주소", async ({ page }) => {
  await registerThisBrowser(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "캐릭터의 휴대폰" })).toBeVisible();
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await expect(page).toHaveURL(/\/p\/[^/]+\/$/);
  await expect(page.getByRole("button", { name: "위로 밀어서 열기" })).toBeVisible();

  // 주소로 바로 열어도 같은 폰
  await page.reload();
  await expect(page.getByRole("button", { name: "위로 밀어서 열기" })).toBeVisible();
});

test("② 내 서버: 앱 바로가기 주소 /p/<폰ID>/<앱>/ — 열면 그 앱, 새로고침해도 그대로", async ({
  page,
}) => {
  await registerThisBrowser(page);
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: /^메신저/ }).click();
  await expect(page).toHaveURL(/\/p\/[^/]+\/messenger\/$/);
  await expect(page.locator(".ms-friend").first()).toBeVisible();
  await page.reload();
  await expect(page.locator(".ms-friend").first()).toBeVisible();
});

test("② 내 서버: 없는 폰 주소", async ({ page }) => {
  await registerThisBrowser(page);
  await page.goto("/p/nope/");
  await expect(page.getByRole("heading", { name: "폰을 찾을 수 없어요" })).toBeVisible();
});

test("② 내 서버: PC에서는 화살표와 메뉴 창", async ({ page }) => {
  await registerThisBrowser(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "다음 폰" }).click();
  await expect(page.getByRole("heading", { name: "새 폰" })).toBeVisible();
  await page.getByRole("button", { name: "메뉴" }).click();
  await expect(page.getByRole("dialog", { name: "메뉴" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "메뉴" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
});

test("② 내 서버: 설치 비밀번호로 등록 → QR 숫자로 새 기기 연결 → 빼기", async ({ browser }) => {
  // 기기 두 대 = 쿠키를 따로 가진 브라우저 두 개
  const ownerCtx = await browser.newContext({ baseURL: ORIGIN });
  const freshCtx = await browser.newContext({ baseURL: ORIGIN });
  const owner = ownerCtx.request;
  const fresh = freshCtx.request;
  const headers = { Origin: ORIGIN };

  expect(await (await owner.get("/api/session")).json()).toMatchObject({
    device: null,
    passwordSet: true,
  });
  expect((await owner.get("/api/devices")).status()).toBe(401);

  const reg = await owner.post("/api/setup/register", { headers, data: { password: PASSWORD } });
  expect(reg.status()).toBe(200);
  expect((await ownerCtx.cookies()).find((c) => c.name === "cp_device")?.httpOnly).toBe(true);
  const me = (await (await owner.get("/api/session")).json()).device;
  expect(me).toMatchObject({ me: true });

  // 원래 기기: 숫자 만들기 → 새 기기: 숫자로 요청
  const { code } = await (await owner.post("/api/pair-device/start", { headers })).json();
  const join = await (
    await fresh.post("/api/pair-device/join", { headers, data: { code } })
  ).json();
  expect(join).toMatchObject({ ok: true });
  const check = () =>
    fresh.get(`/api/pair-device/join/${join.requestId}`, {
      headers: { "X-Join-Secret": join.secret },
    });
  expect(await (await check()).json()).toMatchObject({ state: "pending" });

  // 원래 기기: 요청 보고 허락
  expect(await (await owner.get(`/api/pair-device/${code}`)).json()).toMatchObject({
    state: "requested",
  });
  expect(
    (
      await owner.post(`/api/pair-device/${code}/answer`, { headers, data: { allow: true } })
    ).status(),
  ).toBe(200);
  expect(await (await check()).json()).toMatchObject({ state: "approved" });

  // 새 기기도 이제 기기 목록을 본다
  const list = (await (await fresh.get("/api/devices")).json()).devices as {
    id: string;
    me: boolean;
  }[];
  const freshId = list.find((d) => d.me)?.id;
  expect(freshId).toBeTruthy();

  // 원래 기기가 빼면 새 기기는 다시 등록 전으로
  expect((await owner.delete(`/api/devices/${freshId}`, { headers })).status()).toBe(200);
  expect((await fresh.get("/api/devices")).status()).toBe(401);

  await ownerCtx.close();
  await freshCtx.close();
});

test("② 내 서버: AI 키는 서버에 넣는다 — 키 없음 안내 → AI 설정(서버 저장 안내)", async ({
  page,
}) => {
  await registerThisBrowser(page);
  const keys = await (await page.request.get("/api/ai/keys")).json();
  expect(keys.keys.claude.set).toBe(false);

  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: /^메신저/ }).click();
  await page.locator(".ms-friend").first().click();

  const box = page.getByRole("textbox", { name: "메시지 보내기" });
  await box.fill("나 왔어");
  await box.press("Enter");
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("AI 설정이 아직 없어요", { timeout: 8000 });

  await alert.getByRole("button", { name: "AI 설정" }).click();
  await expect(page.getByText("키는 내 서버에만 암호화해서 저장해요")).toBeVisible();
  await page.getByRole("button", { name: "붙여넣기" }).click();
  const key = page.getByLabel("Claude API 키");
  await key.fill("sk-ant-wrong-000000000000zzzz");
  await key.press("Enter");
  // 서버가 Anthropic에 확인한다: 인터넷이 되면 "맞지 않아요", 막힌 곳이면 "바빠요"
  await expect(
    page.getByRole("status").filter({ hasText: /키가 맞지 않아요|AI 회사가 바빠요/ }),
  ).toBeVisible({ timeout: 15000 });
  // 틀린 키는 이 기기에도 서버에도 남지 않는다
  expect(await page.evaluate(() => localStorage.getItem("cp.ai.v1") ?? "")).not.toContain("wrong");
  expect((await (await page.request.get("/api/ai/keys")).json()).keys.claude.set).toBe(false);

  // 첫 설정 2단계 AI 키 (E2): 키가 없으면 다음은 아직 못 누른다
  await page.goto("/setup/key/");
  await expect(page.getByRole("heading", { name: "AI 키" })).toBeVisible();
  await expect(page.getByText("2 / 3")).toBeVisible();
  await expect(page.getByRole("button", { name: "다음" })).toHaveAttribute("aria-disabled", "true");
  await page.getByRole("button", { name: "나중에 할게요" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("② 내 서버 화면: 설치 비밀번호(E1) → 기기(E4) → 새 기기(E5) 연결 → 빼기", async ({
  browser,
}) => {
  const owner = await (await browser.newContext({ baseURL: ORIGIN })).newPage();
  const fresh = await (await browser.newContext({ baseURL: ORIGIN })).newPage();

  // E1: 등록 전이면 폰 관리 대신 설치 비밀번호.
  // 서버에 기기가 하나도 없으면(이 시험을 혼자 돌릴 때) PC는 먼저 QR(E0)을 보인다 → 이 컴퓨터에서 먼저
  await owner.goto("/");
  const e1 = owner.getByRole("heading", { name: "설치 비밀번호" });
  const here = owner.getByRole("button", { name: "이 컴퓨터에서 먼저 할게요" });
  await expect(e1.or(here)).toBeVisible();
  if (await here.isVisible()) await here.click();
  await expect(e1).toBeVisible();
  await expect(owner.getByText("1 / 3")).toBeVisible();
  const field = owner.getByLabel("설치 비밀번호");
  await field.fill("틀린-비밀번호");
  await owner.getByRole("button", { name: "이 기기 등록" }).click();
  await expect(owner.getByText("비밀번호가 달라요")).toBeVisible();
  await owner.getByRole("button", { name: "잊어버렸어요" }).click();
  await expect(owner.getByText("Variables and Secrets")).toBeVisible();
  await field.fill(PASSWORD);
  await owner.getByRole("button", { name: "이 기기 등록" }).click();
  await expect(owner.getByText("등록됨")).toBeVisible();
  await owner.getByRole("button", { name: "다음" }).click();
  // 등록 다음은 길잡이(W1) ① AI 키 → 나중에 → 폰 관리에 이어서 하기 알약
  await expect(owner.getByRole("heading", { name: "AI 키 넣기" })).toBeVisible();
  await expect(owner.getByText("1 / 5")).toBeVisible();
  await owner.getByRole("button", { name: "나중에", exact: true }).click();
  await expect(owner.getByText("길잡이 1 / 5까지 했어요")).toBeVisible();

  // E4: 메뉴 → 기기
  await owner.getByRole("button", { name: "메뉴" }).click();
  await owner.getByRole("button", { name: "기기", exact: true }).click();
  await expect(owner.getByRole("heading", { name: "기기", level: 1 })).toBeVisible();
  // 앞 시험에서 등록한 기기도 같은 서버에 있다
  await expect(owner.locator(".dv-badge")).toHaveText("이 기기");
  const before = await owner.locator(".dv-row").count();
  // 브라우저 뒤로 가기는 열린 창만 닫고 기기 화면에 남는다
  await owner.getByRole("button", { name: "새 기기 연결" }).click();
  await expect(owner.getByRole("dialog", { name: "새 기기 연결" })).toBeVisible();
  // 창이 그려진 뒤에 뒤로 가기 칸이 쌓인다. 쌓이기 전에 누르면 기기 화면까지 나가니 쌓인 걸 보고 누른다
  await owner.waitForFunction(() => Boolean((history.state as { layer?: number } | null)?.layer));
  await owner.goBack();
  await expect(owner.getByRole("dialog", { name: "새 기기 연결" })).toHaveCount(0);
  await expect(owner.getByRole("heading", { name: "기기", level: 1 })).toBeVisible();
  await owner.getByRole("button", { name: "새 기기 연결" }).click();
  const qr = owner.getByRole("dialog", { name: "새 기기 연결" });
  await expect(qr.getByRole("img", { name: "연결 QR 코드" })).toBeVisible();
  const code = await qr.locator("svg").getAttribute("data-code");
  expect(code).toMatch(/^\d{6}$/);

  // E5: QR 주소로 연다 → 원래 기기의 "연결"을 기다린다
  await fresh.goto(`/join/#${code}`);
  await expect(fresh.getByText("원래 기기에서 ‘연결’을 기다리는 중")).toBeVisible();

  const ask = owner.getByRole("dialog", { name: /연결할까요/ });
  await expect(ask).toBeVisible({ timeout: 8000 });
  await ask.getByRole("button", { name: "연결" }).click();
  await expect(owner.locator(".dv-row")).toHaveCount(before + 1);

  await expect(fresh.getByRole("heading", { name: "연결됐어요" })).toBeVisible({ timeout: 8000 });
  await fresh.getByRole("button", { name: "폰 관리 열기" }).click();
  await expect(fresh.getByRole("button", { name: "메뉴" })).toBeVisible();

  // 빼기: 새 기기는 다시 등록 전 (설치 비밀번호 화면)
  await owner.locator('.dv-row[data-fresh="true"] .dv-remove').click();
  await owner
    .getByRole("dialog", { name: /뺄까요/ })
    .getByRole("button", { name: "빼기" })
    .click();
  await expect(owner.locator(".dv-row")).toHaveCount(before);
  await fresh.reload();
  await expect(fresh.getByRole("heading", { name: "설치 비밀번호" })).toBeVisible();
});

test("② 내 서버 화면: QR 없이 숫자 넣기 — 없는 숫자", async ({ browser }) => {
  const page = await (await browser.newContext({ baseURL: ORIGIN })).newPage();
  await page.goto("/join/");
  await expect(page.getByLabel("원래 기기에 뜬 숫자 6자리")).toBeVisible();
  await page.getByLabel("원래 기기에 뜬 숫자 6자리").fill("000000");
  await expect(page.getByText("맞는 숫자가 없어요")).toBeVisible();
});

test("② 내 서버: 두 기기가 같은 폰을 보고, 한쪽에서 보낸 말이 다른 쪽에 바로 뜬다 (D-03)", async ({
  browser,
}) => {
  const a = await (await browser.newContext({ baseURL: ORIGIN })).newPage();
  const b = await (await browser.newContext({ baseURL: ORIGIN })).newPage();
  await registerThisBrowser(a);
  await registerThisBrowser(b);

  // 같은 폰 (주소의 폰 번호가 같다)
  await a.goto("/");
  await b.goto("/");
  const href = await a.getByRole("link", { name: "열기", exact: true }).getAttribute("href");
  await expect(b.getByRole("link", { name: "열기", exact: true })).toHaveAttribute(
    "href",
    href ?? "",
  );

  // 둘 다 같은 대화방을 연다
  for (const p of [a, b]) {
    await p.getByRole("link", { name: "열기", exact: true }).click();
    await p.getByRole("button", { name: "위로 밀어서 열기" }).click();
    await p.getByRole("button", { name: /^메신저/ }).click();
    await p.locator(".ms-friend").first().click();
  }

  const text = `다른 기기에서 보낸 말 ${Date.now()}`;
  const box = a.getByRole("textbox", { name: "메시지 보내기" });
  await box.fill(text);
  await box.press("Enter");
  await expect(a.getByText(text).first()).toBeVisible();
  // 새로 고침 없이 b에도 뜬다
  await expect(b.getByText(text).first()).toBeVisible({ timeout: 8000 });

  // 새로 열어도 남아 있다 (서버에서 받아 온다)
  const c = await (await browser.newContext({ baseURL: ORIGIN })).newPage();
  await registerThisBrowser(c);
  await c.goto(href ?? "/");
  await c.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await c.getByRole("button", { name: /^메신저/ }).click();
  await c.locator(".ms-friend").first().click();
  await expect(c.getByText(text).first()).toBeVisible();
});

test("② 내 서버: 한 기기에서 넣은 사진을 다른 기기 사진첩에서 보고, 지우면 같이 없어진다 (사진 동기화)", async ({
  browser,
}) => {
  const a = await (await browser.newContext({ baseURL: ORIGIN })).newPage();
  const b = await (await browser.newContext({ baseURL: ORIGIN })).newPage();
  await registerThisBrowser(a);
  await registerThisBrowser(b);
  for (const p of [a, b]) {
    await p.goto("/");
    await p.getByRole("link", { name: "열기", exact: true }).click();
    await p.getByRole("button", { name: "위로 밀어서 열기" }).click();
    await p.getByRole("button", { name: "사진첩", exact: true }).click();
  }
  const before = await b.getByRole("button", { name: /내가 넣은 사진/ }).count();

  const chooser = a.waitForEvent("filechooser");
  await a.getByRole("button", { name: "사진 넣기" }).first().click();
  await (await chooser).setFiles(["tests/e2e/fixtures/sky.jpg"]);
  await expect(a.getByText("사진 1장을 넣었어요")).toBeVisible();

  // b: 새로 고침 없이 목록에 뜨고, 서버에서 받아 그림이 보인다
  const shot = b.getByRole("button", { name: /내가 넣은 사진/ });
  await expect(shot).toHaveCount(before + 1, { timeout: 8000 });
  await expect(shot.first().locator("img")).toBeVisible({ timeout: 10000 });
  const src = await shot.first().locator("img").getAttribute("src");
  expect(src).toMatch(/^blob:/);

  // 서버에도 내용이 있다
  const list = await (await a.request.get("/api/sync?since=0")).json();
  const rec = (list.changes as { key: string; value: unknown }[]).find(
    (c) => c.key.startsWith("photo:") && c.value !== null,
  );
  expect(rec).toBeTruthy();
  const [, owner, id] = (rec?.key ?? "").split(":");
  await expect
    .poll(async () => (await a.request.get(`/api/photos/${owner}/${id}/full`)).status(), {
      timeout: 8000,
    })
    .toBe(200);

  // a에서 지우면 b에서도 없어지고, 서버 내용도 지워진다
  await a
    .getByRole("button", { name: /내가 넣은 사진/ })
    .first()
    .click();
  await a.getByRole("button", { name: "이 사진 지우기" }).click();
  await a.getByRole("button", { name: "지우기", exact: true }).click();
  await expect(a.getByText("사진을 지웠어요")).toBeVisible();
  await expect(shot).toHaveCount(before, { timeout: 8000 });
  await expect
    .poll(async () => (await a.request.get(`/api/photos/${owner}/${id}/full`)).status(), {
      timeout: 8000,
    })
    .toBe(404);
});

test("② 내 서버 화면: 비밀번호가 아직 없으면 첫 화면에서 정한다 (배포 뒤 30분 안)", async ({
  page,
}) => {
  // 시험 서버에는 대시보드 비밀번호가 들어 있어서, 비밀번호가 없는 서버를 흉내 낸다
  let saved = "";
  await page.route("**/api/session", (route) =>
    route.fulfill({
      json: {
        ok: true,
        device: null,
        deviceCount: 0,
        passwordSet: false,
        setupOpenUntil: Date.now() + 25 * 60 * 1000,
      },
    }),
  );
  await page.route("**/api/setup/password", async (route) => {
    saved = (route.request().postDataJSON() as { password: string }).password;
    await route.fulfill({
      json: {
        ok: true,
        device: { id: "d1", name: "Chrome", kind: "pc", createdAt: 1, lastSeenAt: 1, me: true },
      },
    });
  });
  await page.goto("/");
  // PC로 처음 열면 폰으로 옮겨 가게 QR (E0). 이 컴퓨터에서 먼저 하면 E1
  await expect(page.getByRole("heading", { name: /QR을 찍어 주세요/ })).toBeVisible();
  await expect(page.getByRole("img", { name: "폰에서 열 주소 QR" })).toBeVisible();
  await page.getByRole("button", { name: "이 컴퓨터에서 먼저 할게요" }).click();
  await expect(page.getByRole("heading", { name: "설치 비밀번호 정하기" })).toBeVisible();
  await expect(page.getByText("25분 남았어요")).toBeVisible();
  const [pw, again] = [page.getByPlaceholder("8자 이상"), page.getByPlaceholder("한 번 더")];
  const submit = page.getByRole("button", { name: "정하고 이 기기 등록" });

  await pw.fill("short");
  await again.fill("short");
  await submit.click();
  await expect(page.getByText("8자 이상으로 정해 주세요.")).toBeVisible();

  await pw.fill("my-new-password");
  await again.fill("my-new-passw0rd");
  await submit.click();
  await expect(page.getByText("두 칸이 달라요.")).toBeVisible();
  expect(saved).toBe("");

  await again.fill("my-new-password");
  await submit.click();
  await expect(page.getByRole("button", { name: "다음" })).toBeVisible();
  expect(saved).toBe("my-new-password");
});

test("② 내 서버: 폰을 열면 먼저 톡용 AI 설정(키 빼고)을 서버에 알리고, 틀린 값은 받지 않는다 (I-05)", async ({
  page,
}) => {
  await registerThisBrowser(page);
  await page.goto("/");
  const shared = page.waitForRequest(
    (r) => r.url().endsWith("/api/first-talk") && r.method() === "PUT",
  );
  await page.getByRole("link", { name: "열기", exact: true }).click();
  const req = await shared;
  const body = req.postDataJSON() as Record<string, unknown>;
  expect(body.provider).toBe("claude");
  expect(body).not.toHaveProperty("key");
  expect((await req.response())?.status()).toBe(200);

  const bad = await page.request.put("/api/first-talk", {
    headers: { Origin: ORIGIN },
    data: { provider: "claude", model: "../x", depth: "normal", offsetMin: 540 },
  });
  expect(bad.status()).toBe(400);
});

test("② 내 서버: 알림 — 공개 키를 주고, 푸시 회사 주소만 구독으로 받는다 (I-06)", async ({
  page,
}) => {
  await registerThisBrowser(page);
  const key = await page.request.get("/api/push/key", { headers: { Origin: ORIGIN } });
  expect(key.status()).toBe(200);
  const first = ((await key.json()) as { key: string }).key;
  expect(first).toMatch(/^[A-Za-z0-9_-]{80,}$/);
  // 두 번 물어도 같은 키 (키가 바뀌면 기존 구독이 다 끊긴다)
  const again = await page.request.get("/api/push/key", { headers: { Origin: ORIGIN } });
  expect(((await again.json()) as { key: string }).key).toBe(first);

  const keys = { p256dh: "B".repeat(87), auth: "A".repeat(22) };
  const bad = await page.request.put("/api/push/subscription", {
    headers: { Origin: ORIGIN },
    data: { endpoint: "https://evil.example.com/x", keys },
  });
  expect(bad.status()).toBe(400);
  const good = await page.request.put("/api/push/subscription", {
    headers: { Origin: ORIGIN },
    data: { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys },
  });
  expect(good.status()).toBe(200);
  const off = await page.request.delete("/api/push/subscription", { headers: { Origin: ORIGIN } });
  expect(off.status()).toBe(200);
});

test("② 내 서버: ① 바로 쓰기에서 내보낸 백업을 불러오면 다른 기기에도 그대로 간다 (D-06)", async ({
  browser,
}) => {
  // ① 바로 쓰기 (같이 띄운 4174)에서 폰 셋을 내보낸다
  const quick = await (await browser.newContext({ baseURL: "http://localhost:4174" })).newPage();
  await seedThreePhones(quick);
  await quick.goto("/");
  await expect(quick.getByRole("heading", { name: "서하의 휴대폰" })).toBeVisible();
  // 파일 고르기 창은 경로에 한글이 있으면 파일을 받지 못해서 임시 폴더에 둔다
  const path = await exportBackupFile(quick, mkdtempSync(join(tmpdir(), "cp-backup-")));

  // ② 내 서버 기기 a에서 불러온다
  const a = await (await browser.newContext({ baseURL: ORIGIN })).newPage();
  const b = await (await browser.newContext({ baseURL: ORIGIN })).newPage();
  await registerThisBrowser(a);
  await registerThisBrowser(b);
  await a.goto("/settings/backup/");
  await chooseBackupFile(a, path);
  await a
    .getByRole("dialog", { name: "이 백업으로 바꿀까요?" })
    .getByRole("button", { name: "바꾸기" })
    .click();
  await expect(a.getByRole("dialog", { name: "불러오기를 마쳤어요" })).toBeVisible();
  await a
    .getByRole("dialog", { name: "불러오기를 마쳤어요" })
    .getByRole("button", { name: "나중에" })
    .click();
  await expect(a.getByRole("heading", { name: "서하의 휴대폰" })).toBeVisible();

  // 다른 기기 b에도 간다 (서버를 거쳐)
  await b.goto("/");
  await expect(b.getByRole("heading", { name: "서하의 휴대폰" })).toBeVisible({ timeout: 10000 });
  await expect(b.getByText("1 / 3")).toBeVisible();
});

const UA_ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const UA_IPHONE_KAKAO =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.8.0";

test("② 내 서버 화면: 첫 설정 3단계 설치 + 알림 (E3) — 안드로이드 · 아이폰", async ({
  browser,
}) => {
  const android = await (
    await browser.newContext({
      baseURL: ORIGIN,
      userAgent: UA_ANDROID,
      viewport: { width: 390, height: 844 },
    })
  ).newPage();
  await registerThisBrowser(android);
  await android.goto("/setup/key/");
  await android.getByRole("button", { name: "나중에 할게요" }).click();
  await expect(android).toHaveURL(/\/setup\/install\/$/);
  await expect(android.getByRole("heading", { name: "설치하고 알림 켜기" })).toBeVisible();
  await expect(android.getByText("3 / 3")).toBeVisible();
  await expect(android.getByRole("img", { name: "홈 화면에 내 폰 아이콘이 생겨요" })).toBeVisible();
  // 폰 관리 앱("내 폰") 설치 정보
  const href = await android.locator('link[rel="manifest"]').getAttribute("href");
  const m = await (await android.request.get(href ?? "")).json();
  expect(m).toMatchObject({ name: "내 폰", scope: "/", start_url: "/" });
  await android.getByRole("button", { name: "시작하기" }).click();
  await expect(android).toHaveURL(/\/$/);

  // 아이폰 카카오톡 안에서 열면 Safari로 옮기라고 먼저 알린다
  const iphone = await (
    await browser.newContext({
      baseURL: ORIGIN,
      userAgent: UA_IPHONE_KAKAO,
      viewport: { width: 390, height: 844 },
    })
  ).newPage();
  await registerThisBrowser(iphone);
  await iphone.goto("/setup/install/");
  await expect(iphone.getByRole("heading", { name: "홈 화면에 추가하기" })).toBeVisible();
  await expect(iphone.getByRole("alert")).toContainText("Safari에서만 설치돼요");
  await iphone.getByRole("button", { name: "추가했어요" }).click();
  await expect(iphone).toHaveURL(/\/$/);
});

test("② 내 서버 화면: 폰 하나 설치 (E6) — 그 폰 이름·아이콘 설치 정보, 오프라인에서도 열린다 (S-01·S-05)", async ({
  browser,
}) => {
  const ctx = await browser.newContext({ baseURL: ORIGIN });
  const page = await ctx.newPage();
  await registerThisBrowser(page);
  await page.goto("/");
  const name = (await page.locator(".pm-title").textContent()) ?? "";
  await page.getByRole("button", { name: "꾸미기" }).click();
  await page.getByRole("button", { name: /홈 화면에 설치/ }).click();
  await expect(page).toHaveURL(/\/p\/[^/]+\/install\/$/);
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByRole("button", { name: `${name} 열기` })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  const phoneId = /\/p\/([^/]+)\//.exec(page.url())?.[1] ?? "";
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(href).toContain(`phone=${phoneId}`);
  const m = await (await page.request.get(href ?? "")).json();
  expect(m).toMatchObject({ name, id: `/p/${phoneId}/`, start_url: `/p/${phoneId}/` });
  const icon = await page.request.get(m.icons[0].src);
  expect(icon.headers()["content-type"]).toContain("image/svg+xml");

  // 서비스 워커가 화면을 저장해 두면 인터넷이 끊겨도 폰 관리가 열린다
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.locator(".pm-title")).toHaveText(name);
  await ctx.setOffline(true);
  await page.reload();
  await expect(page.locator(".pm-title")).toHaveText(name, { timeout: 10000 });
  await ctx.setOffline(false);
  await ctx.close();
});

test("② 내 서버 화면: 설정 관리 — 새 버전 확인 · 진단 정보 복사(키 없음) · 기본값으로 되돌리기 (D-07~D-09)", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: ORIGIN });
  await registerThisBrowser(page);
  await page.goto("/");
  // 바꿔 둔 설정 (되돌리기 확인용)
  await page.evaluate(() => {
    localStorage.setItem("cp:ui:theme", "light");
    localStorage.setItem(
      "cp:ui:menu-layout",
      JSON.stringify({ menu: { order: [], hidden: ["backup"] } }),
    );
  });
  await page.goto("/settings/ai/");
  await expect(page.getByText("관리", { exact: true })).toBeVisible();

  // 새 버전 확인: 서버의 첫 화면이 그대로면 "최신"
  await page.getByRole("button", { name: /새 버전 확인/ }).click();
  await expect(page.getByText("지금이 최신 버전이에요")).toBeVisible();
  // 새로 배포된 것처럼 첫 화면의 시작 스크립트 이름을 바꾸면 "새 버전 있어요"
  await page.route(`${ORIGIN}/`, async (route) => {
    const res = await route.fetch();
    const html = (await res.text()).replace(/\/assets\/index-[^"]+\.js/, "/assets/index-NEW.js");
    await route.fulfill({ response: res, body: html });
  });
  await page.getByRole("button", { name: /새 버전 확인/ }).click();
  await expect(page.getByRole("button", { name: /새 버전이 있어요/ })).toBeVisible();
  await page.unroute(`${ORIGIN}/`);

  // 진단 정보: 버전·서버 상태가 들어가고 키는 없다
  await page.getByRole("button", { name: /진단 정보 복사/ }).click();
  await expect(page.getByText("진단 정보를 복사했어요. 키는 들어 있지 않아요")).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain("[캐릭터 폰 진단 정보]");
  expect(text).toContain("서버: 내 서버에 연결됨");
  expect(text).toMatch(/버전: [0-9a-f]{7}|버전: dev/);
  expect(text).not.toMatch(/sk-ant-|AIza/);

  // 기본값으로 되돌리기: 취소하면 그대로, 되돌리면 테마·메뉴 순서가 처음으로
  await page.getByRole("button", { name: "기본값으로 되돌리기" }).click();
  const ask = page.getByRole("alertdialog");
  await expect(ask).toContainText("AI 키는 그대로예요");
  await ask.getByRole("button", { name: "취소" }).click();
  expect(await page.evaluate(() => localStorage.getItem("cp:ui:theme"))).toBe("light");
  await page.getByRole("button", { name: "기본값으로 되돌리기" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "되돌리기" }).click();
  await expect(page.getByText("기본값으로 되돌렸어요")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("cp:ui:theme"))).toBe("auto");
  expect(await page.evaluate(() => localStorage.getItem("cp:ui:menu-layout"))).toBeNull();
});
