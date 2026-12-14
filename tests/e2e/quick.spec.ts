import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { mockClaude, mockGemini, withClaudeKey } from "./ai-mock";
import { chooseBackupFile, exportBackupFile } from "./backup";
import { seedThreePhones } from "./seed";

/** 프로필 목록에서 그 사람의 편집 창 → "자세히"로 전체 편집 화면 (시안 S1 B안) */
async function openDetail(page: Page, name: string) {
  await page.getByRole("button", { name: `${name} 고치기`, exact: true }).click();
  await page.getByRole("button", { name: "사진·페어·지우기는 자세히" }).click();
}

test("① 바로 쓰기: 서버 없이 예시 폰 하나로 시작한다", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "캐릭터의 휴대폰" })).toBeVisible();
  await expect(page.getByText("1 / 1")).toBeVisible();
});

test("① 바로 쓰기: 폰을 열면 잠금화면 → 홈 화면", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await expect(page).toHaveURL(/#\/p\/[^/]+\/$/);
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await expect(page.getByRole("button", { name: "메신저, 안 읽은 메시지 2개" })).toBeVisible();
});

test("① 바로 쓰기: 키보드로 넘기고 새로고침해도 데이터가 남는다", async ({ page }) => {
  await seedThreePhones(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "서하의 휴대폰" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading", { name: "도윤의 휴대폰" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "도윤의 휴대폰" })).toBeVisible();
  await page.keyboard.press("End");
  await expect(page.getByRole("heading", { name: "새 폰" })).toBeVisible();
});

test("① 바로 쓰기: 잠금 암호 정하기 → 입력 → 폰 관리에서 지우기", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();

  // 폰 설정 → 잠금 암호 → 새 암호 두 번
  await page.getByRole("button", { name: "폰 설정" }).click();
  await page.getByRole("button", { name: "잠금 암호, 꺼짐" }).click();
  await page.keyboard.type("2580");
  await expect(page.getByRole("heading", { name: "한 번 더 입력" })).toBeVisible();
  await page.keyboard.type("1111");
  await expect(page.getByText("두 번이 달라요. 다시 정해 주세요")).toBeVisible();
  await page.keyboard.type("2580");
  await expect(page.getByRole("heading", { name: "한 번 더 입력" })).toBeVisible();
  await page.keyboard.type("2580");
  await page.getByRole("button", { name: "완료" }).click();
  await expect(page.getByRole("button", { name: "잠금 암호, 켜짐" })).toBeVisible();

  // 다시 잠그면 암호를 묻는다 (폰 설정 → 홈 → 잠금)
  await page.getByRole("button", { name: "홈 화면으로" }).click();
  await page.getByRole("button", { name: "잠금화면으로" }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await expect(page.getByRole("heading", { name: "암호 입력" })).toBeVisible();
  await page.keyboard.type("0000");
  await expect(page.getByText("암호가 달라요")).toBeVisible();
  for (const d of "2580") await page.getByRole("button", { name: d, exact: true }).click();
  await expect(page.getByRole("button", { name: "메신저, 안 읽은 메시지 2개" })).toBeVisible();

  // 폰 관리 → 꾸미기 → 암호 지우기
  await page.goBack();
  await page.getByRole("button", { name: "꾸미기" }).click();
  await page.getByRole("button", { name: "암호 지우기" }).click();
  await expect(page.getByText("잠금 암호를 지웠어요")).toBeVisible();
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await expect(page.getByRole("button", { name: "메신저, 안 읽은 메시지 2개" })).toBeVisible();
});

test("① 바로 쓰기: 메신저 — 보내기 → 답장 → 지우기 → 새 대화방", async ({ page }) => {
  await withClaudeKey(page);
  const sent = await mockClaude(page, [
    { text: "헐 진짜? 고생했다\n\n떨렸을 텐데 끝까지 해낸 거 멋있어\n\n오늘은 일찍 쉬어" },
  ]);
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: "메신저, 안 읽은 메시지 2개" }).click();

  // 친구 목록 → 대화방. 열면 안 읽은 메시지가 읽음이 된다
  await expect(page.getByRole("heading", { name: "메신저" })).toBeVisible();
  await page.getByRole("button", { name: /^캐릭터, 오늘 뭐 했어\?/ }).click();
  await expect(
    page.getByRole("button", { name: /대화방 목록 열기\. 지금 기본 대화방/ }),
  ).toBeVisible();

  // 보내면 "1" → 입력 중 → 답장이 말풍선 여러 개로
  const box = page.getByRole("textbox", { name: "메시지 보내기" });
  await box.fill("오늘 발표했어");
  await box.press("Enter");
  await expect(page.locator(".ms-unseen")).toHaveText("1");
  await expect(page.getByRole("status", { name: "캐릭터, 입력하고 있어요" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^캐릭터: 오늘은 일찍 쉬어/ })).toBeVisible({
    timeout: 8000,
  });
  await expect(page.getByRole("button", { name: /^캐릭터: 헐 진짜\? 고생했다/ })).toBeVisible();
  await expect(page.locator(".ms-unseen")).toHaveCount(0);

  // AI에 보낸 것: 이 기기에 저장한 키, 캐릭터 설정이 든 지시문, 방금 보낸 말과 지금 시각
  const req = sent[0];
  expect((await req?.allHeaders())?.authorization).toBe("Bearer sk-ant-test-0000000000a1b2");
  const body = req?.postDataJSON();
  expect(body.model).toBe("claude-opus-5-5");
  expect(body.stream).toBe(true);
  expect(body.system[0].text).toContain('"캐릭터"');
  expect(body.output_config).toEqual({ effort: "medium" });
  const last = body.messages[body.messages.length - 1];
  expect(last.role).toBe("user");
  expect(last.content[0].text).toContain("오늘 발표했어");
  expect(last.content[1].text).toMatch(/^\[지금: /);

  // 오른쪽 클릭(길게 누르기) → 지우기
  await page.getByRole("button", { name: /^캐릭터: 오늘은 일찍 쉬어/ }).click({ button: "right" });
  await expect(page.getByRole("menuitem", { name: "답장 다시 받기" })).toBeVisible();
  await page.getByRole("menuitem", { name: "지우기" }).click();
  await expect(page.getByRole("button", { name: /^캐릭터: 오늘은 일찍 쉬어/ })).toHaveCount(0);

  // 새 대화방은 첫 인사로 시작
  await page.getByRole("button", { name: /대화방 목록 열기/ }).click();
  await page.getByRole("button", { name: "새 대화방", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /^캐릭터: 왔어\? 여기선 무슨 얘기 할까/ }),
  ).toBeVisible();

  // 새로고침해도 남고, 친구 목록에 대화방 수가 보인다
  await page.reload();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: "메신저", exact: true }).click();
  await expect(page.getByText("대화방 2")).toBeVisible();

  // 홈 바로 메신저를 닫는다
  await page.getByRole("button", { name: "홈 화면으로" }).click();
  await expect(page.getByRole("button", { name: "폰 설정" })).toBeVisible();
});

test("① 바로 쓰기: 대화방 — 이름 바꾸기 → 비우기 → 지우기 (F5·F6)", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: "메신저, 안 읽은 메시지 2개" }).click();
  await page.getByRole("button", { name: /^캐릭터, 오늘 뭐 했어\?/ }).click();

  // 대화방이 하나면 지우기는 막힌다
  await page.getByRole("button", { name: /대화방 목록 열기/ }).click();
  await page.getByRole("button", { name: "기본 대화방 더 보기" }).click();
  const del = page.getByRole("button", { name: "지우기", exact: true });
  await expect(del).toBeDisabled();
  await del.click({ force: true });
  await expect(page.getByText("대화방이 하나뿐이면 지울 수 없어요")).toBeVisible();

  // 이름 바꾸기: 같은 서랍 안에서
  await page.getByRole("button", { name: "이름 바꾸기", exact: true }).click();
  const field = page.getByRole("textbox", { name: "대화방 이름" });
  await expect(field).toHaveValue("기본 대화방");
  await expect(page.getByRole("button", { name: "저장" })).toBeDisabled();
  await field.fill("겨울 이야기");
  await expect(page.getByText("6 / 20")).toBeVisible();
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("이름을 바꿨어요")).toBeVisible();
  await expect(page.getByRole("button", { name: "겨울 이야기, 지금 대화방 열기" })).toBeVisible();

  // 비우기: 확인 창 → 메시지가 사라지고 방과 이름은 남는다
  await page.getByRole("button", { name: "겨울 이야기 더 보기" }).click();
  await page.getByRole("button", { name: "비우기", exact: true }).click();
  await expect(page.getByText("‘겨울 이야기’를 비울까요?")).toBeVisible();
  await page.getByRole("button", { name: "비우기", exact: true }).click();
  await expect(page.getByText("대화방을 비웠어요")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /^캐릭터: 오늘 뭐 했어\?/ })).toHaveCount(0);

  // 새 대화방을 만든 뒤, 지금 보던 방을 지우면 남은 방으로 간다
  await page.getByRole("button", { name: /대화방 목록 열기/ }).click();
  await page.getByRole("button", { name: "새 대화방", exact: true }).click();
  await page.getByRole("button", { name: /대화방 목록 열기\. 지금 새 대화방/ }).click();
  await page.getByRole("button", { name: "새 대화방 더 보기" }).click();
  await page.getByRole("button", { name: "지우기", exact: true }).click();
  await expect(page.getByText("‘새 대화방’ 대화방을 지울까요?")).toBeVisible();
  await page.getByRole("button", { name: "지우기", exact: true }).click();
  await expect(page.getByText("대화방을 지웠어요")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /대화방 목록 열기\. 지금 겨울 이야기/ }),
  ).toBeVisible();
});

test("① 바로 쓰기: 날짜 구분선 → 달력 → 그날로 가기 (F7)", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: "메신저, 안 읽은 메시지 2개" }).click();
  await page.getByRole("button", { name: /^캐릭터, 오늘 뭐 했어\?/ }).click();

  await page
    .getByRole("button", { name: /누르면 달력이 열려요$/ })
    .first()
    .click();
  const sheet = page.getByRole("dialog", { name: "날짜로 가기" });
  await expect(sheet).toBeVisible();
  await expect(
    sheet.getByText("점이 있는 날은 이 대화방에서 얘기한 날이에요.", { exact: false }),
  ).toBeVisible();
  // 대화한 날은 누를 수 있고, 누르면 서랍이 닫히며 그날 구분선이 빛난다
  const talked = sheet.getByRole("button", { name: /메시지 \d+개$/ }).first();
  await talked.click();
  await expect(sheet).toHaveCount(0);
  await expect(page.locator(".ms-day[data-flash]")).toHaveCount(1);
});

test("① 바로 쓰기: 계산기 (X5)", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: "계산기" }).click();
  for (const k of ["1", "2", "더하기", "3", "곱하기", "4", "계산하기"]) {
    await page.getByRole("button", { name: k, exact: true }).click();
  }
  await expect(page.getByRole("status", { name: "화면 60" })).toBeVisible();
  await expect(page.getByText("15 × 4 =")).toBeVisible();
  // 키보드로도
  await page.keyboard.press("Escape");
  await page.keyboard.type("1000*3");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status", { name: "화면 3,000" })).toBeVisible();
  // Backspace는 마지막 자리만 지운다
  await page.keyboard.type("456");
  await page.keyboard.press("Backspace");
  await expect(page.getByRole("status", { name: "화면 45" })).toBeVisible();
  await page.getByRole("button", { name: "홈 화면으로" }).click();
  await expect(page.getByRole("button", { name: "폰 설정" })).toBeVisible();
});

test("① 바로 쓰기: 시계 — 스톱워치 랩 · 타이머, 닫았다 열어도 이어진다 (X4)", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: "시계" }).click();
  await expect(page.getByRole("timer", { name: /^지금 \d+시 \d+분$/ }).first()).toBeVisible();

  await page.getByRole("tab", { name: "스톱워치" }).click();
  await page.getByRole("button", { name: "시작" }).click();
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: "랩" }).click();
  await expect(page.getByText("랩 1")).toBeVisible();

  // 홈으로 나갔다 다시 열어도 스톱워치 화면과 랩이 남는다
  await page.getByRole("button", { name: "홈 화면으로" }).click();
  await page.getByRole("button", { name: "시계" }).click();
  await expect(page.getByText("랩 1")).toBeVisible();
  await page.getByRole("button", { name: "멈춤" }).click();
  await page.getByRole("button", { name: "초기화" }).click();
  await expect(page.getByRole("timer", { name: "스톱워치 00:00.00" })).toBeVisible();

  await page.getByRole("tab", { name: "타이머" }).click();
  await page.getByRole("button", { name: "1분" }).click();
  await expect(page.getByRole("timer", { name: "타이머 1분 0초 남음" })).toBeVisible();
  await page.getByRole("button", { name: "시작" }).click();
  await expect(page.getByRole("button", { name: "1분" })).toBeDisabled();
  // 1초도 안 돼 멈추면 남은 시간이 그대로 1분이라 '계속' 대신 '시작'이 된다. 1초 줄어든 걸 보고 멈춘다
  await expect(page.getByRole("timer", { name: "타이머 0분 59초 남음" })).toBeVisible();
  await page.getByRole("button", { name: "멈춤" }).click();
  await expect(page.getByRole("button", { name: "계속" })).toBeVisible();
  await page.getByRole("button", { name: "취소" }).click();
  await expect(page.getByRole("timer", { name: "타이머 1분 0초 남음" })).toBeVisible();
});

test("① 바로 쓰기: 쓰던 메모는 홈으로 나가도 남고, 타이머는 앱을 닫아도 울린다", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();

  // 완료를 누르지 않고 홈으로 나가도 메모가 저장된다
  await page.getByRole("button", { name: "메모", exact: true }).click();
  await page.getByRole("button", { name: "새 메모" }).first().click();
  await page.getByRole("textbox", { name: "메모 내용" }).fill("나가기 전에 쓴 말");
  await page.getByRole("button", { name: "홈 화면으로" }).click();
  await page.getByRole("button", { name: "메모", exact: true }).click();
  await expect(page.getByRole("button", { name: /^나가기 전에 쓴 말, / })).toBeVisible();
  await expect(page.getByText("메모 1")).toBeVisible();
  // Esc로도 저장하고 목록으로 돌아간다
  await page.getByRole("button", { name: /^나가기 전에 쓴 말, / }).click();
  await page.getByRole("textbox", { name: "메모 내용" }).fill("Esc로 닫은 말");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /^Esc로 닫은 말, / })).toBeVisible();
  await page.getByRole("button", { name: "홈 화면으로" }).click();

  // 타이머를 켜고 시계 앱을 닫아도 끝나면 안내가 뜬다
  await page.getByRole("button", { name: "시계" }).click();
  await page.getByRole("tab", { name: "타이머" }).click();
  await page.getByRole("button", { name: "1분" }).click();
  await page.getByRole("button", { name: "시작" }).click();
  await page.getByRole("button", { name: "홈 화면으로" }).click();
  await page.clock.runFor(61_000);
  await expect(page.getByText("타이머가 끝났어요")).toBeVisible();
});

test("① 바로 쓰기: 달력 — 오늘 나눈 말 → 그날 대화 보기 (X3)", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: /^달력 위젯/ }).click();

  await expect(page.getByRole("heading", { name: /^\d+월$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "다음 달" })).toBeDisabled();
  const today = page.getByRole("button", { name: /오늘, 메시지 \d+개$/ });
  await expect(today).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/· 오늘$/)).toBeVisible();

  await page.getByRole("button", { name: "그날 대화 보기" }).click();
  await expect(page.getByRole("button", { name: /대화방 목록 열기/ })).toBeVisible();
  await expect(page.locator(".ms-day[data-flash]")).toHaveCount(1);
});

test("① 바로 쓰기: 메모 — 쓰기 → 캐릭터에게 보여 주기 → 고치기 → 지우기 (X2)", async ({ page }) => {
  await withClaudeKey(page);
  const sent = await mockClaude(page, [{ text: "장 보는 거 나도 같이 갈래" }]);
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: "메모", exact: true }).click();
  await expect(page.getByText("메모가 없어요")).toBeVisible();

  await page.getByRole("button", { name: "새 메모" }).first().click();
  await page.getByRole("textbox", { name: "메모 제목" }).fill("장보기");
  await page.getByRole("textbox", { name: "메모 내용" }).fill("우유, 달걀");

  // 캐릭터에게 보여 주면 한마디가 붙는다
  await page.getByRole("button", { name: "캐릭터에게 보여 주기" }).click();
  await expect(page.getByText("장 보는 거 나도 같이 갈래")).toBeVisible();
  expect(JSON.stringify(sent[0]?.postDataJSON().messages)).toContain("우유, 달걀");

  await page.getByRole("button", { name: "완료" }).click();
  await expect(page.getByText("메모를 저장했어요")).toBeVisible();
  await expect(page.getByText("메모 1")).toBeVisible();

  // 새로고침해도 남고, 다시 열어 고칠 수 있다
  await page.reload();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: "메모", exact: true }).click();
  await page.getByRole("button", { name: /^장보기, / }).click();
  await page.getByRole("textbox", { name: "메모 제목" }).fill("장보기 목록");
  await page.getByRole("button", { name: "메모 목록으로" }).click();
  await expect(page.getByRole("button", { name: /^장보기 목록, / })).toBeVisible();

  // 지우기는 확인을 거친다
  await page.getByRole("button", { name: /^장보기 목록, / }).click();
  await page.getByRole("button", { name: "이 메모 지우기" }).click();
  await page.getByRole("button", { name: "지우기", exact: true }).click();
  await expect(page.getByText("메모를 지웠어요")).toBeVisible();
  await expect(page.getByText("메모 0")).toBeVisible();
});

test("① 바로 쓰기: 다른 앱에 있을 때 답장이 오면 배너 → 대화방, 행동 묘사 켜고 끄기 (P-08·C-14)", async ({
  page,
}) => {
  await withClaudeKey(page);
  await mockClaude(page, [{ text: "*웃으며* 왔어?\n\n오늘 어땠어" }]);
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: /^메신저/ }).click();
  await page.locator(".ms-friend", { hasText: "캐릭터" }).click();

  // 보내고 바로 메모 앱으로 가도 답장은 계속 오고, 위에 배너가 내려온다
  const box = page.getByRole("textbox", { name: "메시지 보내기" });
  await box.fill("나 왔어");
  await box.press("Enter");
  await page.getByRole("button", { name: "홈 화면으로" }).click();
  await page.getByRole("button", { name: "메모", exact: true }).click();
  const banner = page.getByRole("button", { name: /^캐릭터의 새 메시지: 오늘 어땠어/ });
  await expect(banner).toBeVisible({ timeout: 8000 });
  await expect(page.locator(".nb-count")).toHaveText("2");

  // 누르면 그 대화방. 별표 몸짓은 흐린 기울임 글씨로
  await banner.click();
  await expect(page.getByRole("button", { name: /대화방 목록 열기/ })).toBeVisible();
  await expect(page.locator(".ms-act")).toHaveText("웃으며");
  await expect(page.getByRole("button", { name: /^캐릭터: 웃으며 왔어\?/ })).toBeVisible();

  // 페어 편집에서 끄면 몸짓 없이 말만
  await page.goto("/#/profiles/");
  await openDetail(page, "캐릭터");
  await page.getByRole("link", { name: /캐릭터 × 나/ }).click();
  const acts = page.getByRole("switch", { name: "행동 묘사" });
  await expect(acts).toHaveAttribute("aria-checked", "true");
  await acts.click();
  await expect(page.getByText("캐릭터가 말만 해요. 몸짓이나 표정은 적지 않아요.")).toBeVisible();
  await page.getByRole("button", { name: "저장" }).click();
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: /^메신저/ }).click();
  await page.locator(".ms-friend", { hasText: "캐릭터" }).click();
  await expect(page.getByRole("button", { name: /^캐릭터: 왔어\? / })).toBeVisible();
  await expect(page.locator(".ms-act")).toHaveCount(0);
});

test("① 바로 쓰기: 나갔다 바로 돌아오면 배너 없이 그 방에서 답장을 받는다", async ({ page }) => {
  await withClaudeKey(page);
  await mockClaude(page, [{ text: "돌아왔네" }]);
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: /^메신저/ }).click();
  await page.locator(".ms-friend", { hasText: "캐릭터" }).click();
  const box = page.getByRole("textbox", { name: "메시지 보내기" });
  await box.fill("잠깐만");
  await box.press("Enter");
  await page.getByRole("button", { name: "홈 화면으로" }).click();
  await page.getByRole("button", { name: /^메신저/ }).click();
  await page.locator(".ms-friend", { hasText: "캐릭터" }).click();
  await expect(page.getByRole("button", { name: /^캐릭터: 돌아왔네/ })).toBeVisible({
    timeout: 8000,
  });
  await expect(page.locator(".nb[data-show=true]")).toHaveCount(0);
});

test("① 바로 쓰기: 캐릭터·나·페어 — 고치기 → 나가기 확인 → 새로 만들기 → 지우기", async ({
  page,
}) => {
  await seedThreePhones(page);
  await page.goto("/");
  await page.getByRole("button", { name: "메뉴" }).click();
  await page.getByRole("button", { name: "프로필", exact: true }).click();
  await expect(page).toHaveURL(/#\/profiles\/$/);

  // 고치기: 저장은 고친 것이 있을 때만 켜지고, 저장하지 않고 나가려 하면 묻는다
  await openDetail(page, "서하");
  await page.getByRole("textbox", { name: "성격·배경" }).fill("26살 그림책 편집자");
  await page.getByRole("textbox", { name: "말투 예시" }).fill("밥은 먹었어?\n우산 챙겨");
  await page.getByRole("radio", { name: "말풍선" }).click();
  await expect(page.locator(".pf-bubble")).toHaveText(["밥은 먹었어?", "우산 챙겨"]);
  await page.getByRole("button", { name: "프로필로" }).click();
  await expect(page.getByRole("dialog", { name: "고친 내용을 버릴까요?" })).toBeVisible();
  await page.getByRole("button", { name: "계속 고치기" }).click();
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("저장했어요")).toBeVisible();

  // 페어가 쓰는 캐릭터는 지울 수 없고, 페어로 가서 첫 인사를 고친다
  await page.getByRole("button", { name: "캐릭터 지우기" }).click();
  await expect(page.getByRole("dialog", { name: "서하를 지금은 지울 수 없어요" })).toBeVisible();
  await page.getByRole("button", { name: "페어로 가기" }).click();
  await expect(page.getByText("서하 × 나")).toBeVisible();
  await page.getByRole("textbox", { name: "첫 인사" }).fill("늦었네?");
  await page.getByRole("radio", { name: "자주" }).click();
  await page.getByRole("switch", { name: "방해 금지 시간" }).click();
  await expect(page.getByRole("combobox", { name: "방해 금지 시작" })).toHaveValue("1");
  await page.getByRole("button", { name: "저장" }).click();
  await page.getByRole("button", { name: "뒤로" }).click();
  await page.getByRole("button", { name: "프로필로" }).click();
  await page.getByRole("button", { name: "서하 고치기" }).click();
  await expect(page.getByRole("textbox", { name: "성격·배경" })).toHaveValue("26살 그림책 편집자");
  await page.getByRole("button", { name: "완료" }).click();

  // 새 캐릭터: 만들면 그 번호 주소로 바뀌고, 페어가 없으니 바로 지울 수 있다
  await page.getByRole("button", { name: "새 프로필 만들기" }).click();
  await page.getByRole("button", { name: "새 캐릭터" }).click();
  await page.getByRole("textbox", { name: "이름" }).fill("하람");
  await page.getByRole("button", { name: "만들기" }).click();
  await expect(page.getByText("하람을 만들었어요")).toBeVisible();
  await expect(page).toHaveURL(/#\/characters\/(?!new)[^/]+\/$/);
  await page.getByRole("button", { name: "캐릭터 지우기" }).click();
  await page.getByRole("button", { name: "지우기", exact: true }).click();
  await expect(page).toHaveURL(/#\/profiles\/$/);
  await expect(page.getByRole("button", { name: "하람 고치기" })).toHaveCount(0);

  // 페어를 지우면 그 캐릭터도 지울 수 있게 된다
  await openDetail(page, "리아");
  await page.getByRole("link", { name: /리아 × 나/ }).click();
  await page.getByRole("button", { name: "페어 지우기" }).click();
  await expect(page.getByRole("dialog", { name: "리아 × 나 페어를 지울까요?" })).toBeVisible();
  await page.getByRole("button", { name: "지우기", exact: true }).click();
  await expect(page.getByText("페어를 지웠어요")).toBeVisible();
  await page.getByRole("button", { name: "캐릭터 지우기" }).click();
  await page.getByRole("button", { name: "지우기", exact: true }).click();
  await expect(page.getByRole("button", { name: "리아 고치기" })).toHaveCount(0);

  // 새로고침해도 남고, 나 편집에는 남은 페어 수가 보인다 (예전 /me/ 주소도 프로필로)
  await page.reload();
  await page.goto("/#/me/");
  await page.getByRole("button", { name: "서하 고치기" }).click();
  await expect(page.getByRole("textbox", { name: "성격·배경" })).toHaveValue("26살 그림책 편집자");
  await page.getByRole("button", { name: "완료" }).click();
  await openDetail(page, "나");
  await expect(page.getByText("이 나로 대화하는 페어 2")).toBeVisible();
});

test("① 바로 쓰기: AI — 키 없음 안내 → AI 설정(키 확인) → 다시 보내기 → 한도 안내 → Gemini", async ({
  page,
}) => {
  await mockClaude(page, [{ text: "왔구나\n\n기다렸어" }, { status: 429 }]);
  await mockGemini(page, "응 나 여기 있어");
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: /^메신저/ }).click();
  await page.locator(".ms-friend").first().click();

  // 키가 없으면 보낸 말은 남고 안내 카드가 뜬다
  const box = page.getByRole("textbox", { name: "메시지 보내기" });
  await box.fill("나 왔어");
  await box.press("Enter");
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("AI 설정이 아직 없어요", { timeout: 8000 });
  await expect(page.getByRole("button", { name: /^나: 나 왔어/ })).toBeVisible();

  // 대화방 위에 AI 설정이 열린다. 붙여넣기를 막은 브라우저는 입력칸이 열린다
  await alert.getByRole("button", { name: "AI 설정" }).click();
  await expect(page.getByRole("heading", { name: "설정", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Anthropic에서 키 받기" })).toBeVisible();
  await page.getByRole("button", { name: "붙여넣기" }).click();
  const key = page.getByLabel("Claude API 키");
  await key.fill("sk-ant-wrong-000000000000zzzz");
  await key.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "키가 맞지 않아요" })).toBeVisible();
  await page.getByRole("button", { name: "붙여넣기" }).click();
  await page.getByLabel("Claude API 키").fill("sk-ant-test-0000000000a1b2");
  await page.getByLabel("Claude API 키").press("Enter");
  await expect(page.getByText("연결됐어요")).toBeVisible();
  await expect(page.getByText("sk-ant-••••••••a1b2")).toBeVisible();
  await expect(page.getByRole("radio", { name: /Opus 5\.5/ })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await page.getByRole("radio", { name: "깊게" }).click();
  await expect(page.getByText("오래 생각하고 답해요")).toBeVisible();

  // 돌아와서 다시 보내기 → 답장
  await page.getByRole("button", { name: "뒤로" }).click();
  await page.getByRole("alert").getByRole("button", { name: "다시 보내기" }).click();
  await expect(page.getByRole("button", { name: /^캐릭터: 기다렸어/ })).toBeVisible({
    timeout: 8000,
  });
  await expect(page.getByRole("alert")).toHaveCount(0);

  // 한도 오류 → 한도 안내 (한도 확인 버튼)
  await box.fill("또 얘기하자");
  await box.press("Enter");
  await expect(page.getByRole("alert")).toContainText("AI 사용 한도에 닿았어요", { timeout: 8000 });
  await expect(page.getByRole("alert").getByRole("button", { name: "한도 확인" })).toBeVisible();

  // 폰 관리 → 설정 → Gemini: 키를 확인하면 모델 목록을 받아 온다
  await page.goto("/#/settings/ai/");
  await page.getByRole("radio", { name: "Gemini" }).click();
  await expect(
    page.getByText("키를 넣으면 쓸 수 있는 모델 목록을 Google에서 받아 와요."),
  ).toBeVisible();
  await page.getByRole("button", { name: "붙여넣기" }).click();
  await page.getByLabel("Gemini API 키").fill("AIzaTest00000000009xQe");
  await page.getByLabel("Gemini API 키").press("Enter");
  await expect(page.getByText("AIza••••••••9xQe")).toBeVisible();
  await expect(page.getByRole("radio", { name: /Gemini 4 Carbon/ })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  // 회사마다 키를 따로 기억한다
  await page.getByRole("radio", { name: "Claude" }).click();
  await expect(page.getByText("sk-ant-••••••••a1b2")).toBeVisible();
  await page.getByRole("radio", { name: "Gemini" }).click();

  // Gemini로 답장 받기 (새로고침해도 설정이 남는다)
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: /^메신저/ }).click();
  await page.locator(".ms-friend").first().click();
  await page.getByRole("textbox", { name: "메시지 보내기" }).fill("거기 있어?");
  await page.getByRole("textbox", { name: "메시지 보내기" }).press("Enter");
  await expect(page.getByRole("button", { name: /^캐릭터: 응 나 여기 있어/ })).toBeVisible({
    timeout: 8000,
  });
});

test("① 바로 쓰기: 폰에 페어 담기 → 새 페어 → 대화 시작 → 새 폰 만들기", async ({ page }) => {
  await seedThreePhones(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "서하의 휴대폰" })).toBeVisible();

  // 꾸미기 → 페어: 이 폰의 페어 목록
  await page.getByRole("button", { name: "꾸미기" }).click();
  await page.getByRole("button", { name: "페어", exact: true }).click();
  await expect(page).toHaveURL(/#\/phones\/[^/]+\/pairs\/$/);
  await page.getByRole("button", { name: "편집" }).click();
  await page.getByRole("button", { name: "완료" }).click();

  // 페어 담기 → 새 페어 만들기: 캐릭터를 고르면 나를 고르는 목록이 이어서 뜬다
  await page.getByRole("button", { name: "페어 담기" }).click();
  await page.getByRole("button", { name: "새 페어 만들기" }).click();
  await expect(page).toHaveURL(/#\/phones\/[^/]+\/pairs\/new\/$/);
  await page.getByRole("button", { name: "캐릭터 고르기" }).first().click();
  await page.getByRole("radio", { name: /서하/ }).click();
  await page.getByRole("radio", { name: /^나/ }).click();
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  await expect(page.getByText("서하 × 나 페어를 만들었어요")).toBeVisible();

  // 대화 시작하기: 그 폰을 열고, 잠금을 풀면 메신저가 바로 열린다
  await page.getByRole("button", { name: "대화 시작하기" }).click();
  await expect(page).toHaveURL(/#\/p\/[^/]+\/$/);
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await expect(page.getByRole("textbox").first()).toBeVisible();

  // 새 폰: 첫 페어를 고르면 이름이 채워지고, 만들면 폰 관리에서 그 폰이 보인다
  await page.goto("/#/phones/new/");
  await page.getByRole("button", { name: /^캐릭터/ }).click();
  await page.getByRole("radio", { name: /리아/ }).click();
  await page.getByRole("radio", { name: /^나/ }).click();
  await page.getByRole("radio", { name: "라일락" }).click();
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  await expect(page.getByText("리아의 휴대폰을 만들었어요")).toBeVisible();
  await page.getByRole("button", { name: "폰 관리로" }).last().click();
  await expect(page.getByRole("heading", { name: "리아의 휴대폰" })).toBeVisible();
  await expect(page.getByText("4 / 4")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "리아의 휴대폰" })).toBeVisible();
});

test("① 바로 쓰기: 꾸미기 → 배경 — 잠금화면만 그러데이션으로 바꾸고 바깥 흐림 조절 (P-07 기본 배경)", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "캐릭터의 휴대폰" })).toBeVisible();

  await page.getByRole("button", { name: "꾸미기" }).click();
  await page.getByRole("button", { name: "배경", exact: true }).click();
  await expect(page).toHaveURL(/#\/phones\/[^/]+\/wallpaper\/$/);

  // 잠금화면만 → 그러데이션 · 밤바다
  await page
    .getByRole("radiogroup", { name: "적용할 화면" })
    .getByRole("radio", { name: "잠금화면" })
    .click();
  await page
    .getByRole("radiogroup", { name: "배경 모양" })
    .getByRole("radio", { name: "그러데이션" })
    .click();
  await page.getByRole("option", { name: "그러데이션 · 밤바다" }).click();
  await expect(page.getByRole("option", { name: "그러데이션 · 밤바다, 고름" })).toBeVisible();

  // 바깥 배경 흐림을 0으로
  await page.getByRole("slider", { name: "바깥 배경 흐림 정도" }).fill("0");
  await expect(page.getByText("흐림 없음")).toBeVisible();

  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("꾸미기를 저장했어요")).toBeVisible();

  // 폰을 열면 잠금화면은 그러데이션, 풀면 홈은 그대로 물방울
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await expect(page.locator('.wallpaper[data-kind="grad"]').first()).toBeVisible();
  await expect(page.locator(".phone-stage")).toHaveCSS("--stage-blur", "0px");
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await expect(page.getByRole("button", { name: "메신저, 안 읽은 메시지 2개" })).toBeVisible();
  await expect(page.locator('.wallpaper[data-kind="blob"]').first()).toBeVisible();
});

test("① 바로 쓰기: 폰 설정 — 이름 바꾸기, 자동 잠금, 배너 끄기, 배경 다녀오기 (L1)", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: "폰 설정" }).click();
  await expect(page.getByRole("heading", { name: "폰 설정" })).toBeVisible();

  // 이름 바꾸기 창: 그대로면 저장이 꺼져 있다
  await page.getByRole("button", { name: /^이 폰: 캐릭터의 휴대폰/ }).click();
  const sheet = page.getByRole("dialog", { name: "폰 이름 바꾸기" });
  await expect(sheet.getByRole("button", { name: "저장" })).toBeDisabled();
  await sheet.getByLabel("폰 이름").fill("캐릭터 폰");
  await expect(sheet.getByLabel("통신사 이름")).toHaveCount(0);
  await sheet.getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("이름을 바꿨어요")).toBeVisible();
  await expect(page.getByRole("button", { name: "이 폰: 캐릭터 폰. 이름 바꾸기" })).toBeVisible();

  // 자동 잠금 → 안 함
  await page.getByRole("button", { name: "자동 잠금, 5분" }).click();
  await page.getByRole("radio", { name: "안 함" }).click();
  await expect(page.getByRole("radio", { name: "안 함" })).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "폰 설정으로" }).click();
  await expect(page.getByRole("button", { name: "자동 잠금, 안 함" })).toBeVisible();

  // 새 메시지 배너 끄기
  const banner = page.getByRole("switch", { name: "새 메시지 배너" });
  await expect(banner).toHaveAttribute("aria-checked", "true");
  await banner.click();
  await expect(banner).toHaveAttribute("aria-checked", "false");

  // 배경화면 → 꾸미기 · 배경 → 뒤로 오면 잠금화면(왼쪽 위 비어 있음) → 풀면 폰 설정이 다시 열린다
  await page.getByRole("button", { name: /^배경화면/ }).click();
  await expect(page).toHaveURL(/#\/phones\/[^/]+\/wallpaper\/$/);
  await page.getByRole("button", { name: "폰 관리로" }).click();
  await expect(page.locator(".statusbar--lock > span").first()).toBeEmpty();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await expect(page.getByRole("switch", { name: "새 메시지 배너" })).toHaveAttribute(
    "aria-checked",
    "false",
  );
});

test("① 바로 쓰기: 사진첩 — 사진 넣기 → 한 장 보기 → 배경으로 쓰기 → 지우면 배경도 돌아온다 (X-01)", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: "사진첩", exact: true }).click();
  await expect(page.getByText("아직 사진이 없어요", { exact: false })).toBeVisible();

  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "사진 넣기" }).first().click();
  await (await chooser).setFiles(["tests/e2e/fixtures/sky.jpg", "tests/e2e/fixtures/sea.jpg"]);
  await expect(page.getByText("사진 2장을 넣었어요")).toBeVisible();
  await expect(page.getByText("사진 2", { exact: true })).toBeVisible();

  // 한 장 보기: 다음 사진으로, 배경으로 쓰기 → 잠금화면만
  await page
    .getByRole("button", { name: /내가 넣은 사진/ })
    .first()
    .click();
  await expect(page.getByText("1 / 2")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("2 / 2")).toBeVisible();
  await page.getByRole("button", { name: "배경으로 쓰기" }).click();
  await page.getByRole("button", { name: "잠금화면만" }).click();
  await expect(page.getByText("잠금화면 배경으로 바꿨어요")).toBeVisible();

  // 새로고침해도 사진과 배경이 남는다
  await page.reload();
  await expect(page.locator('.wallpaper[data-kind="photo"] img').first()).toBeVisible();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: "사진첩 위젯" }).click();
  await expect(page.getByText("사진 2", { exact: true })).toBeVisible();

  // 배경으로 쓴 사진(두 번째)을 지우면 잠금화면은 처음 배경으로
  await page
    .getByRole("button", { name: /내가 넣은 사진/ })
    .last()
    .click();
  await page.getByRole("button", { name: "이 사진 지우기" }).click();
  await page.getByRole("button", { name: "지우기", exact: true }).click();
  await expect(page.getByText("사진을 지웠어요")).toBeVisible();
  await page.getByRole("button", { name: "사진 모아 보기로" }).click();
  await expect(page.getByText("사진 1", { exact: true })).toBeVisible();
  await expect(page.locator('.wallpaper[data-kind="photo"]')).toHaveCount(0);
});

test("① 바로 쓰기: 메신저 사진 보내기 — 다른 앨범에서 → 보내기 → AI가 사진을 받는다, 사진첩에도 남는다 (C-07)", async ({
  page,
}) => {
  await withClaudeKey(page);
  const sent = await mockClaude(page, [{ text: "오 이거 언제 찍은 거야?" }]);
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: "메신저, 안 읽은 메시지 2개" }).click();
  await page.locator(".ms-friend", { hasText: "캐릭터" }).click();

  // + → 사진 보내기 서랍. 사진첩이 비어 있으면 안내, 다른 앨범에서 고르면 골라 둔다
  await page.getByRole("button", { name: "사진 보내기" }).click();
  const drawer = page.getByRole("dialog", { name: "사진 보내기" });
  await expect(drawer.getByText("사진첩에 사진이 없어요", { exact: false })).toBeVisible();
  await expect(drawer.getByRole("button", { name: "보내기", exact: true })).toBeDisabled();
  const chooser = page.waitForEvent("filechooser");
  await drawer.getByRole("button", { name: "다른 앨범에서" }).click();
  await (await chooser).setFiles("tests/e2e/fixtures/sky.jpg");
  await expect(drawer.getByRole("option", { name: "사진 1, 고름" })).toBeVisible();
  await drawer.getByRole("button", { name: "보내기", exact: true }).click();

  // 사진 말풍선 → 답장. AI 요청에 사진(base64 JPEG)이 들어 있다
  await expect(page.locator(".ms-row[data-mine='true'] .ms-photo img")).toBeVisible();
  await expect(page.locator(".ms-bubble", { hasText: "오 이거 언제 찍은 거야?" })).toBeVisible();
  const body = sent[sent.length - 1]?.postDataJSON() as {
    messages: { content: string | { type: string; source?: { media_type: string } }[] }[];
  };
  const last = body.messages[body.messages.length - 1]?.content;
  expect(Array.isArray(last) && last[0]?.type).toBe("image");
  expect(Array.isArray(last) && last[0]?.source?.media_type).toBe("image/jpeg");

  // 보낸 사진은 사진첩에도 있다
  await page.getByRole("button", { name: "홈 화면으로" }).click();
  await page.getByRole("button", { name: "사진첩", exact: true }).click();
  await expect(page.getByText("사진 1", { exact: true })).toBeVisible();
});

test("① 바로 쓰기: 프로필 사진 — 앨범에서 고르기 → 맞추기 → 저장하면 메신저에도 나온다 → 기본 그림으로 (H4)", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "메뉴" }).click();
  await page.getByRole("button", { name: "프로필", exact: true }).click();
  await openDetail(page, "캐릭터");

  // 사진이 없으면 아래 창에 고르기 · 취소만
  await page.getByRole("button", { name: "사진 바꾸기" }).click();
  const sheet = page.getByRole("dialog", { name: "사진" });
  await expect(sheet.getByRole("button")).toHaveText(["앨범에서 고르기", "취소"]);
  const chooser = page.waitForEvent("filechooser");
  await sheet.getByRole("button", { name: "앨범에서 고르기" }).click();
  await (await chooser).setFiles("tests/e2e/fixtures/sky.jpg");

  // 맞추기: 끌어서 옮기고 막대로 키운 뒤 완료
  const crop = page.getByRole("dialog", { name: "사진 맞추기" });
  await expect(crop).toBeVisible();
  await crop.getByRole("slider", { name: "확대" }).fill("180");
  const box = await crop.locator(".pf-crop-stage").boundingBox();
  if (!box) throw new Error("맞추기 칸이 없어요");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 20, { steps: 4 });
  await page.mouse.up();
  await crop.getByRole("button", { name: "완료" }).click();
  await expect(page.getByText("사진을 넣었어요. 저장하면 반영돼요")).toBeVisible();
  await expect(page.locator(".pf-preview .avatar-photo")).toHaveCount(3);

  // 저장하면 메신저 친구 목록과 대화방에도
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("저장했어요")).toBeVisible();
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: /^메신저/ }).click();
  await expect(page.locator(".ms .avatar-photo").first()).toBeVisible();

  // 다시 맞추기 · 기본 그림으로
  await page.goto("/");
  await page.getByRole("button", { name: "메뉴" }).click();
  await page.getByRole("button", { name: "프로필", exact: true }).click();
  await openDetail(page, "캐릭터");
  await page.getByRole("button", { name: "사진 바꾸기" }).click();
  await expect(sheet.getByRole("button")).toHaveText([
    "앨범에서 고르기",
    "사진 다시 맞추기",
    "기본 그림으로",
    "취소",
  ]);
  await sheet.getByRole("button", { name: "사진 다시 맞추기" }).click();
  await expect(crop.getByRole("slider", { name: "확대" })).toHaveValue("180");
  await page.keyboard.press("Escape");
  await expect(crop).toBeHidden();
  await page.getByRole("button", { name: "사진 바꾸기" }).click();
  await sheet.getByRole("button", { name: "기본 그림으로" }).click();
  await expect(page.getByText("이름 첫 글자로 보여요")).toBeVisible();
  await expect(page.locator(".pf-preview .avatar-photo")).toHaveCount(0);
});

test("① 바로 쓰기: 앱 아이콘 — 사진으로 바꾸고 저장하면 홈 화면에, 사진을 지우면 기본으로 (L2)", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: "폰 설정", exact: true }).click();
  await page.getByRole("button", { name: "앱 아이콘, 기본" }).click();

  // 사진첩이 비어 있으면 다른 앨범에서 고른다 → 고른 앱(달력)이 바로 바뀐다
  await expect(page.getByText("이 폰 사진첩에 사진이 없어요", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "저장" })).toHaveAttribute("aria-disabled", "true");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "다른 앨범에서" }).click();
  await (await chooser).setFiles("tests/e2e/fixtures/sky.jpg");
  await expect(page.getByRole("button", { name: "달력 아이콘, 내 사진, 고름" })).toBeVisible();

  // 메모도 같은 사진으로 → 기본으로 되돌렸다가 다시
  await page.getByRole("button", { name: "메모 아이콘, 기본" }).click();
  await page.getByRole("option", { name: "사진 1" }).click();
  await expect(page.getByRole("option", { name: "사진 1, 고름" })).toBeVisible();
  await page.getByRole("button", { name: "기본 아이콘으로" }).click();
  await expect(page.getByRole("button", { name: "메모 아이콘, 기본, 고름" })).toBeVisible();
  await page.getByRole("option", { name: "사진 1" }).click();
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("홈 화면 아이콘을 바꿨어요")).toBeVisible();
  await page.getByRole("button", { name: "폰 설정으로" }).click();
  await expect(page.getByRole("button", { name: "앱 아이콘, 내 사진 2개" })).toBeVisible();

  // 홈 화면: 사진 아이콘 2개, 이름은 그대로
  await page.getByRole("button", { name: "홈 화면으로" }).click();
  await expect(page.locator(".home .home-icon-photo")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "달력", exact: true })).toBeVisible();

  // 사진첩에서 그 사진을 지우면 기본 아이콘으로 돌아간다
  await page.getByRole("button", { name: "사진첩", exact: true }).click();
  await page
    .getByRole("button", { name: /내가 넣은 사진/ })
    .first()
    .click();
  await page.getByRole("button", { name: "이 사진 지우기" }).click();
  await page.getByRole("button", { name: "지우기", exact: true }).click();
  await expect(page.getByText("사진을 지웠어요")).toBeVisible();
  await page.getByRole("button", { name: "홈 화면으로" }).click();
  await expect(page.locator(".home .home-icon-photo")).toHaveCount(0);
});

test("① 바로 쓰기: 폰 테마 — 포인트 색·위젯 재질·시계·아이콘 모양을 고르고 저장하면 폰에 반영 (M1)", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: "폰 설정", exact: true }).click();
  await page.getByRole("button", { name: /^테마, 자동/ }).click();

  const save = page.getByRole("button", { name: "저장" });
  await expect(save).toHaveAttribute("aria-disabled", "true");
  await page.getByRole("radio", { name: "밤바다" }).click();
  await page.getByRole("radio", { name: "진하게" }).click();
  await page.getByRole("radio", { name: "얇게" }).click();
  await page.getByRole("radio", { name: "동그라미" }).click();
  await page.getByRole("radio", { name: "포인트 색 바탕" }).click();
  await save.click();
  await expect(page.getByText("테마를 바꿨어요")).toBeVisible();
  await page.getByRole("button", { name: "폰 설정으로" }).click();
  await expect(page.getByRole("button", { name: "테마, 밤바다" })).toBeVisible();

  // 폰 틀에 값이 깔린다: 아이콘은 동그라미, 포인트 색 바탕
  await page.getByRole("button", { name: "홈 화면으로" }).click();
  const frame = page.locator(".frame");
  await expect(frame).toHaveAttribute("data-icon-fill", "accent");
  const clockIcon = page.getByRole("button", { name: "시계", exact: true }).locator(".home-icon");
  await expect(clockIcon).toHaveCSS("border-radius", "50%");
  await expect(page.locator(".home-today")).toHaveCSS(
    "background-color",
    "rgba(255, 255, 255, 0.32)",
  );

  // 새로고침해도 잠금화면 시계는 얇게
  await page.reload();
  await expect(page.locator(".lock-clock")).toHaveCSS("font-weight", "200");
});

test("① 바로 쓰기: 채팅방 테마 — 크림 → 내 테마 꾸미기 → 테마 파일 불러오기·빼기 (M2)", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: "폰 설정", exact: true }).click();
  await page.getByRole("button", { name: "채팅방 테마, 기본 (폰 색)" }).click();

  // 내 테마: 색과 둥글기
  await page.getByRole("radio", { name: "내 테마" }).click();
  await page.getByRole("radio", { name: "배경 색 5" }).click();
  await page.getByRole("slider", { name: "말풍선 둥글기" }).fill("22");
  await expect(page.locator(".tc-preview .tc-bubble--me")).toHaveCSS(
    "border-top-left-radius",
    "22px",
  );

  // 테마 파일 불러오기 → 새 칸으로 고름 → 빼면 기본으로
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "테마 파일 불러오기 (.ktheme)" }).click();
  await (await chooser).setFiles("tests/e2e/fixtures/spring.ktheme");
  await expect(page.getByText("테마를 불러왔어요")).toBeVisible();
  await expect(page.getByRole("radio", { name: "봄날 (불러옴)" })).toBeChecked();
  await expect(page.locator(".tc-preview .tc-bubble--me")).toHaveCSS(
    "background-color",
    "rgb(247, 168, 184)",
  );
  await page.getByRole("button", { name: "봄날 (불러옴) 빼기" }).click();
  await expect(page.getByRole("radio", { name: "기본 (폰 색)" })).toBeChecked();

  // 크림으로 저장하면 대화방 바탕이 크림, 글자는 어둡게
  await page.getByRole("radio", { name: "크림" }).click();
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("채팅방 테마를 바꿨어요")).toBeVisible();
  await page.getByRole("button", { name: "홈 화면으로" }).click();
  await page.getByRole("button", { name: /^메신저/ }).click();
  await page
    .getByRole("button", { name: /캐릭터/ })
    .first()
    .click();
  await expect(page.locator(".ms-chat")).toHaveAttribute("data-look", "light");
  await expect(page.locator(".ms-chat")).toHaveCSS("background-color", "rgb(243, 238, 230)");
});

test("① 바로 쓰기: 사진 배경 — 꾸미기에서 내 사진을 맞춰 잠금·홈에, 채팅방 배경 사진 (K3 · M4)", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "꾸미기" }).click();
  await page.getByRole("button", { name: "배경", exact: true }).click();

  // 다른 앨범에서 고르면 사진첩에 들어가고, 바로 맞추기 화면
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "다른 앨범에서 사진 고르기" }).click();
  await (await chooser).setFiles("tests/e2e/fixtures/sky.jpg");
  const crop = page.getByRole("dialog", { name: "사진 맞추기" });
  await expect(crop).toBeVisible();
  await crop.getByRole("slider", { name: "확대" }).fill("150");
  await crop.getByRole("button", { name: "완료" }).click();
  await expect(page.getByText("잠금·홈 배경에 넣었어요")).toBeVisible();
  await expect(page.getByRole("option", { name: "사진 1, 고름" })).toBeVisible();
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("꾸미기를 저장했어요")).toBeVisible();

  // 폰 관리 카드 미리 보기도 작은 그림(320px)이 아니라 원본으로 그린다 (화질)
  await page.goto("/");
  const card = page.locator('.pm-card .wallpaper[data-kind="photo"] img').first();
  await expect(card).toBeVisible();
  await expect
    .poll(() => card.evaluate((img) => (img as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(1000);

  // 폰을 열면 잠금화면이 맞춘 사진 (1.5배)
  await page.getByRole("link", { name: "열기", exact: true }).click();
  const wall = page.locator('.wallpaper[data-kind="photo"] img').first();
  await expect(wall).toBeVisible();
  await expect(wall).toHaveCSS("transform", /matrix\(1\.5, 0, 0, 1\.5/);

  // 채팅방 테마 → 배경 사진: 사진 고르기 → 어둡게 50 → 저장하면 대화방에 깔린다
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: "폰 설정", exact: true }).click();
  await page.getByRole("button", { name: /^채팅방 테마/ }).click();
  await page.getByRole("radio", { name: "사진 고르기" }).click();
  await expect(page.getByRole("option", { name: "사진 1, 고름" })).toBeVisible();
  await page.getByRole("slider", { name: "배경 사진 어둡게" }).fill("50");
  await expect(page.locator(".tc-preview .chat-photo")).toBeVisible();
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("채팅방 테마를 바꿨어요")).toBeVisible();
  await page.getByRole("button", { name: "홈 화면으로" }).click();
  await page.getByRole("button", { name: /^메신저/ }).click();
  await page
    .getByRole("button", { name: /캐릭터/ })
    .first()
    .click();
  await expect(page.locator(".ms-chat")).toHaveAttribute("data-look", "dark");
  await expect(page.locator(".ms-chat .chat-photo img")).toBeVisible();
  await expect(page.locator(".ms-chat .chat-photo-dim")).toHaveCSS(
    "background-color",
    "rgba(10, 8, 12, 0.5)",
  );
});

test("① 바로 쓰기: 바깥 배경에 내 사진 — 흐림 0이면 원본으로 또렷하게 (K4)", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "꾸미기" }).click();
  await page.getByRole("button", { name: "배경", exact: true }).click();

  await page.getByRole("radio", { name: "따로 고르기" }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "바깥 배경에 쓸 사진 넣기" }).click();
  await (await chooser).setFiles("tests/e2e/fixtures/sea.jpg");
  const pickRow = page.getByRole("listbox", { name: "바깥 배경 고르기" });
  await expect(pickRow.getByRole("option", { name: "사진 1, 고름" })).toBeVisible();
  // 배경 한 줄에도 같은 사진이 생긴다 (잠금·홈에는 아직 안 씀)
  await expect(
    page
      .getByRole("listbox", { name: "배경", exact: true })
      .getByRole("option", { name: "사진 1" }),
  ).toBeVisible();
  await page.getByRole("slider", { name: "바깥 배경 흐림 정도" }).fill("0");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("꾸미기를 저장했어요")).toBeVisible();

  // 넓은 화면에서 폰을 열면 바깥에 그 사진이 원본으로 깔린다
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  // 내 폰 목록 화면 바깥에도 그 사진이 깔린다
  const listBg = page.locator(".pm-bg-photo img");
  await expect(listBg).toBeVisible();
  await expect
    .poll(() => listBg.evaluate((img) => (img as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(1000);
  await page.getByRole("link", { name: "열기", exact: true }).click();
  const outer = page.locator(".phone-stage-photo img");
  await expect(outer).toBeVisible();
  await expect
    .poll(() => outer.evaluate((img) => (img as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(1000);
});

test("① 바로 쓰기: 내 앱 폴더의 예시 앱이 홈 빈칸에 뜨고, 값을 기억한다", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: "물 마시기" }).click();
  await expect(page.getByRole("heading", { name: "물 마시기" })).toBeVisible();
  await page.getByRole("button", { name: "한 잔 마셨어요" }).click();
  await expect(page.locator(".water-count")).toHaveText("1 / 8잔");
  await page.reload();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: "물 마시기" }).click();
  await expect(page.locator(".water-count")).toHaveText("1 / 8잔");
});

test("① 바로 쓰기: 브라우저 뒤로 가기는 맨 위 화면부터 하나씩 닫고, 왼쪽 가장자리 밀기도 뒤로", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();

  // 메신저 → 대화방 → 뒤로 = 친구 목록 → 뒤로 = 홈
  await page.getByRole("button", { name: /^메신저/ }).click();
  await page.locator(".ms-friend").first().click();
  const box = page.getByRole("textbox", { name: "메시지 보내기" });
  await expect(box).toBeVisible();
  await page.goBack();
  await expect(box).toHaveCount(0);
  await expect(page.locator(".ms-friend").first()).toBeVisible();
  await page.goBack();
  await expect(page.locator(".ms")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "메모", exact: true })).toBeVisible();

  // 메모 쓰기 → 왼쪽 가장자리에서 밀기 = 목록으로
  await page.getByRole("button", { name: "메모", exact: true }).click();
  await page.getByRole("button", { name: "새 메모" }).first().click();
  await expect(page.locator(".memo-edit")).toHaveCount(1);
  const frame = await page.locator(".frame").boundingBox();
  if (!frame) throw new Error("폰 화면이 없어요");
  const y = frame.y + frame.height / 2;
  await page.mouse.move(frame.x + 4, y);
  await page.mouse.down();
  await page.mouse.move(frame.x + 60, y, { steps: 4 });
  await page.mouse.move(frame.x + 160, y, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator(".memo-edit")).toHaveCount(0);

  // 홈 바로 앱을 닫은 뒤 뒤로 = 폰 관리 (사이트를 벗어나지 않는다)
  await page.getByRole("button", { name: "홈 화면으로" }).click();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "캐릭터의 휴대폰" })).toBeVisible();

  // 폰 관리 메뉴 창도 뒤로 가기로 닫힌다
  await page.getByRole("button", { name: "메뉴" }).click();
  await expect(page.getByRole("dialog", { name: "메뉴" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog", { name: "메뉴" })).toBeHidden();
  await expect(page.getByRole("heading", { name: "캐릭터의 휴대폰" })).toBeVisible();
});

test("① 바로 쓰기: 폰 관리 메뉴 편집 — 숨기기 · 순서 바꾸기 · 다 숨기기 (시안 Q1)", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "메뉴" }).click();
  const menu = page.getByRole("dialog", { name: "메뉴" });
  const rows = menu.locator(".pm-menu-label");
  await expect(rows).toHaveText(["프로필", "기기", "백업", "설정"]);

  // 편집: 기기·백업을 숨기고, 설정을 키보드 ↑로 맨 위로
  await menu.getByRole("button", { name: "편집" }).click();
  await expect(menu.getByText("메뉴 편집")).toBeVisible();
  await expect(menu.getByRole("button", { name: "닫기" })).toHaveCount(0);
  await menu.getByRole("button", { name: "기기 숨기기" }).click();
  await menu.getByRole("button", { name: "백업 숨기기" }).click();
  await expect(menu.getByText("숨긴 항목")).toBeVisible();
  await menu.getByRole("button", { name: "설정 옮기기" }).focus();
  await page.keyboard.press("ArrowUp");
  await expect(menu.getByRole("button", { name: "설정 옮기기" })).toBeFocused();

  // 손잡이 끌기: 맨 위 설정을 한 줄 아래로
  const grip = await menu.getByRole("button", { name: "설정 옮기기" }).boundingBox();
  if (!grip) throw new Error("손잡이가 없어요");
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2 + 56, { steps: 5 });
  await page.mouse.up();
  await menu.getByRole("button", { name: "완료" }).click();
  await expect(rows).toHaveText(["프로필", "설정"]);

  // 새로고침해도 남는다
  await page.reload();
  await page.getByRole("button", { name: "메뉴" }).click();
  await expect(rows).toHaveText(["프로필", "설정"]);

  // 다 숨기면 안내 카드, 편집 단추는 남는다
  await menu.getByRole("button", { name: "편집" }).click();
  for (const name of ["프로필", "설정"]) {
    await menu.getByRole("button", { name: `${name} 숨기기` }).click();
  }
  await menu.getByRole("button", { name: "완료" }).click();
  await expect(menu.getByText("모든 항목을 숨겼어요.")).toBeVisible();
  await expect(menu.getByRole("button", { name: "편집" })).toBeVisible();
});

test("① 바로 쓰기: 설정에서 밝게·어둡게·자동 — 잠금화면은 배경화면 색 그대로 (T7)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/#/settings/ai/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("radio", { name: "자동" })).toHaveAttribute("aria-checked", "true");

  // 밝게: 폰 밖 바탕이 밝아지고, 새로고침해도 남는다
  await page.getByRole("radio", { name: "밝게" }).click();
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "light");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(242, 240, 243)");

  // 잠금화면 글자는 밝음에서도 흰색
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await expect(page.locator(".frame-lock .statusbar")).toHaveCSS("color", "rgb(255, 255, 255)");

  // 자동이면 기기 설정을 따라간다
  await page.goto("/#/settings/ai/");
  await page.getByRole("radio", { name: "자동" }).click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(html).toHaveAttribute("data-theme", "light");
});

test("① 바로 쓰기: 폰 목록으로 나가기 — 홈 바 위로 밀기 · Esc (R1·R2)", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await expect(page.getByRole("button", { name: "메신저, 안 읽은 메시지 2개" })).toBeVisible();
  // 잠금이 풀리는 움직임(420ms)이 끝난 뒤
  await page.waitForTimeout(600);
  // 홈 바를 위로 밀면 폰 목록으로
  const bar = page.getByRole("button", { name: /잠금화면으로/ });
  const box = await bar.boundingBox();
  if (!box) throw new Error("홈 바가 없어요");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 40, { steps: 4 });
  await page.mouse.move(x, y - 90, { steps: 4 });
  await page.mouse.up();
  await expect(page).toHaveURL(/#?\/?$/);
  await expect(page.getByRole("heading", { name: "캐릭터의 휴대폰" })).toBeVisible();

  // Esc로도 나간다
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await expect(page).toHaveURL(/#\/p\/[^/]+\/$/);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "캐릭터의 휴대폰" })).toBeVisible();
});

test("① 바로 쓰기: 예전 메뉴 편집(캐릭터·나)은 프로필 한 줄로 옮겨진다", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "cp:ui:menu-layout",
      JSON.stringify({
        menu: { order: ["settings", "personas", "devices", "characters"], hidden: ["characters"] },
      }),
    );
  });
  await page.goto("/");
  await page.getByRole("button", { name: "메뉴" }).click();
  await expect(page.getByRole("dialog", { name: "메뉴" }).locator(".pm-menu-label")).toHaveText([
    "설정",
    "프로필",
    "기기",
    // 예전 배치에 없던 새 줄(백업)은 맨 뒤에 붙는다
    "백업",
  ]);
});

test("① 바로 쓰기: 프로필 — 창에서 바로 고치면 저장되고, 같은 페어의 나로 바꿔 고친다 (S1 B안)", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "메뉴" }).click();
  await page.getByRole("button", { name: "프로필", exact: true }).click();
  await expect(page.getByRole("heading", { name: "프로필" })).toBeVisible();
  await expect(page.getByRole("region", { name: "캐릭터" })).toBeVisible();
  await expect(page.getByRole("region", { name: "나" })).toBeVisible();

  // 캐릭터 줄을 누르면 새 화면이 아니라 편집 창
  await page.getByRole("button", { name: "캐릭터 고치기" }).click();
  const sheet = page.getByRole("dialog", { name: "프로필" });
  await expect(sheet).toBeVisible();
  await expect(page).toHaveURL(/#\/profiles\/$/);
  await sheet.getByRole("textbox", { name: "이름" }).fill("서윤");
  await sheet.getByRole("textbox", { name: "성격·배경" }).fill("꽃집 사장");
  await expect(sheet.getByRole("status")).toHaveText("저장됨");

  // 같은 페어의 나로 바꿔 고치기
  await sheet.getByRole("tab", { name: "나" }).click();
  await expect(sheet.getByRole("tab", { name: "나" })).toHaveAttribute("aria-selected", "true");
  await sheet.getByRole("textbox", { name: "나에 대해" }).fill("야근이 잦은 회사원");
  await expect(sheet.getByRole("status")).toHaveText("저장됨");
  await sheet.getByRole("button", { name: "완료" }).click();
  await expect(sheet).toBeHidden();

  // 목록과 새로고침 뒤에도 남는다
  await expect(page.getByRole("button", { name: "서윤 고치기" })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "나 고치기" }).click();
  await expect(sheet.getByRole("textbox", { name: "나에 대해" })).toHaveValue("야근이 잦은 회사원");
  await sheet.getByRole("tab", { name: "서윤" }).click();
  await expect(sheet.getByRole("textbox", { name: "성격·배경" })).toHaveValue("꽃집 사장");

  // 사진·페어·지우기는 자세히 (지금의 전체 편집 화면)
  await sheet.getByRole("button", { name: "사진·페어·지우기는 자세히" }).click();
  await expect(page).toHaveURL(/#\/characters\/[^/]+\/$/);
  await expect(page.getByRole("button", { name: "캐릭터 지우기" })).toBeVisible();
});

test("① 바로 쓰기: 대화가 끊기고 몇 시간 지나면 캐릭터가 먼저 톡을 보낸다 (I-03·I-04)", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-12-14T12:00:00+09:00") });
  await withClaudeKey(page);
  const requests = await mockClaude(page, [{ text: "잘 왔어" }, { text: "뭐 해?\n\n심심하다" }]);
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: /^메신저/ }).click();
  await page.locator(".ms-friend", { hasText: "캐릭터" }).click();
  const box = page.getByRole("textbox", { name: "메시지 보내기" });
  await box.fill("나 왔어");
  await box.press("Enter");
  await expect(page.getByRole("button", { name: /^캐릭터: 잘 왔어/ })).toBeVisible({
    timeout: 8000,
  });
  await page.getByRole("button", { name: "홈 화면으로" }).click();

  // 보통 빈도: 약 4시간(±20%) 조용하면 먼저 톡
  await page.clock.fastForward("05:10:00");
  await page.clock.runFor("00:00:31");
  // 안 읽은 메시지로 쌓인다 (배너는 시계를 빨리 돌리는 동안 이미 올라갔다)
  await expect(page.getByRole("button", { name: "메신저, 안 읽은 메시지 2개" })).toBeVisible({
    timeout: 8000,
  });
  await expect(page.getByRole("button", { name: /^캐릭터, 지금: 심심하다/ })).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(requests[1]?.postData()).toContain("먼저 메시지를 보낼 차례");

  // 답하지 않으면 다음은 간격이 두 배라 금방 또 오지 않는다
  await page.clock.fastForward("02:00:00");
  await page.clock.runFor("00:00:31");
  expect(requests).toHaveLength(2);
});

test("① 바로 쓰기: 하루 한도 — 닿으면 잠금화면에 알림 → 설정의 한도 칸, 끄기는 확인 창 (I-07·I-08, 시안 F1)", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-12-14T12:00:00+09:00") });
  await page.addInitScript(() => {
    if (!localStorage.getItem("cp.firstTalk.limits.v1"))
      localStorage.setItem(
        "cp.firstTalk.limits.v1",
        JSON.stringify({ on: true, perPair: 20, total: 1 }),
      );
  });
  await withClaudeKey(page);
  await mockClaude(page, [{ text: "잘 왔어" }, { text: "뭐 해?" }]);
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await page.getByRole("button", { name: "위로 밀어서 열기" }).click();
  await page.getByRole("button", { name: /^메신저/ }).click();
  await page.locator(".ms-friend", { hasText: "캐릭터" }).click();
  const box = page.getByRole("textbox", { name: "메시지 보내기" });
  await box.fill("나 왔어");
  await box.press("Enter");
  await expect(page.getByRole("button", { name: /^캐릭터: 잘 왔어/ })).toBeVisible({
    timeout: 8000,
  });
  await page.getByRole("button", { name: "홈 화면으로" }).click();
  await page.clock.fastForward("05:10:00");
  await page.clock.runFor("00:00:31");
  await expect(page.getByRole("button", { name: "메신저, 안 읽은 메시지 1개" })).toBeVisible({
    timeout: 8000,
  });

  // 다시 열면 잠금화면에 "캐릭터 폰" 한도 알림
  await page.reload();
  const cap = page.getByRole("button", { name: /캐릭터 폰.*오늘 먼저 톡을 다 썼어요/ });
  await expect(cap).toBeVisible();
  await cap.click();
  await expect(page.getByRole("heading", { name: "설정" })).toBeVisible();
  await expect(page.getByText("1 / 1회")).toBeVisible();
  // 바로 쓰기에는 알림이 없다: 설정의 알림 줄은 "내 서버 버전에서" (I-06)
  await expect(page.getByRole("button", { name: /먼저 톡 알림.*내 서버 버전에서/ })).toBeVisible();

  // 한 칸 늘리기 → 끄기는 확인 창을 거친다
  await page.getByRole("button", { name: "모두 합쳐서 늘리기" }).click();
  await expect(page.getByText("1 / 30회")).toBeVisible();
  await page.getByRole("switch", { name: "한도 지키기" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("AI 사용량과 비용이 크게 늘 수 있어요");
  await page.getByRole("button", { name: "끄기" }).click();
  await expect(page.getByRole("switch", { name: "한도 지키기" })).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await expect(page.getByText("한도가 꺼져 있어요. 먼저 톡이 횟수 제한 없이 와요.")).toBeVisible();

  // 하루 한 번: 다시 와도 알림은 없다
  await page.goto("/");
  await page.getByRole("link", { name: "열기", exact: true }).click();
  await expect(page.getByRole("button", { name: "위로 밀어서 열기" })).toBeVisible();
  await expect(page.getByText("오늘 먼저 톡을 다 썼어요")).toHaveCount(0);
});

test("① 바로 쓰기: 백업 — 내보내기 → 다른 브라우저에서 불러오면 전부 바뀐다, 잘못된 파일은 막는다 (D-04·D-05)", async ({
  page,
  browser,
}, info) => {
  await seedThreePhones(page);
  // 한 번도 백업하지 않고 8일 썼다: 메뉴에 빨간 점, 독 위 알림
  await page.addInitScript(() => {
    if (localStorage.getItem("cp:backup:v1")) return;
    const since = Date.now() - 8 * 24 * 60 * 60 * 1000;
    localStorage.setItem("cp:backup:v1", JSON.stringify({ since, lastBackupAt: null }));
  });
  await page.goto("/");
  await expect(page.getByText("아직 백업하지 않았어요")).toBeVisible();
  await page.getByRole("button", { name: "나중에" }).click();
  await expect(page.getByText("아직 백업하지 않았어요")).toBeHidden();

  // 파일 고르기 창은 경로에 한글이 있으면 파일을 받지 못해서 임시 폴더에 둔다
  const dir = mkdtempSync(join(tmpdir(), "cp-backup-"));
  const path = await exportBackupFile(page, dir);
  await expect(page.getByText("방금 전")).toBeVisible();
  const text = readFileSync(path, "utf8");
  expect(text).not.toMatch(/apiKey|sk-ant/);

  // 새 브라우저 (예시 폰 하나)에서 불러온다
  const other = await (await browser.newContext({ baseURL: info.project.use.baseURL })).newPage();
  await other.goto("/");
  await expect(other.getByRole("heading", { name: "캐릭터의 휴대폰" })).toBeVisible();
  await other.getByRole("button", { name: "메뉴" }).click();
  await other.getByRole("button", { name: "백업", exact: true }).click();

  // 잘못된 파일
  const bad = join(dir, "bad.json");
  writeFileSync(bad, '{"hello":1}');
  await chooseBackupFile(other, bad);
  await expect(other.getByRole("dialog", { name: "이 파일은 열 수 없어요" })).toBeVisible();
  await other
    .getByRole("dialog", { name: "이 파일은 열 수 없어요" })
    .getByRole("button", { name: "닫기" })
    .click();

  // 맞는 파일: 요약 → 바꾸기 → 폰 관리에 서하·도윤·리아, AI 키 안내
  await chooseBackupFile(other, path);
  const dialog = other.getByRole("dialog", { name: "이 백업으로 바꿀까요?" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("지금 데이터를 모두 바꿔요.")).toBeVisible();
  await dialog.getByRole("button", { name: "바꾸기" }).click();
  await expect(other.getByRole("dialog", { name: "불러오기를 마쳤어요" })).toBeVisible();
  await other
    .getByRole("dialog", { name: "불러오기를 마쳤어요" })
    .getByRole("button", { name: "나중에" })
    .click();
  await expect(other.getByRole("heading", { name: "서하의 휴대폰" })).toBeVisible();
  await expect(other.getByText("1 / 3")).toBeVisible();
  await other.reload();
  await expect(other.getByRole("heading", { name: "서하의 휴대폰" })).toBeVisible();
});

test("① 바로 쓰기: 다른 곳 대화 가져오기 — .txt 올리기 → 비용 확인 → 분석 → 줄 고치기·빼기 → 페어·프로필에 넣기 (I1)", async ({
  page,
}) => {
  await withClaudeKey(page);
  const draft = {
    relationship: ["서하와 나는 사귄 지 석 달 된 연인이다"],
    memory: ["둘이 바다에 다녀왔다", "나는 약속에 자주 늦는다"],
    personality: ["다정하지만 잘 삐친다"],
    speech: ["왔어? 오늘 좀 늦었네."],
  };
  const sent = await mockClaude(page, [{ text: `정리했어요\n${JSON.stringify(draft)}` }]);
  await seedThreePhones(page);
  await page.goto("/");
  await page.getByRole("button", { name: "메뉴" }).click();
  await page.getByRole("button", { name: "프로필", exact: true }).click();
  await openDetail(page, "서하");
  await page.getByRole("button", { name: "캐릭터 지우기" }).click();
  await page.getByRole("button", { name: "페어로 가기" }).click();

  // ① 넣기: 아무것도 없으면 다음이 꺼져 있다
  await page.getByRole("button", { name: /다른 곳 대화 가져오기/ }).click();
  const dialog = page.getByRole("dialog", { name: "다른 곳 대화 가져오기" });
  await expect(dialog.getByText("대화 넣기")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "다음" })).toBeDisabled();
  const txt = [
    "﻿# 서하 대화 기록",
    "# 추출일: 2026. 12. 14.",
    "# 메시지 수: 4",
    "",
    "[서하]",
    "왔어? 오늘 좀 늦었네.",
    "",
    "[나]",
    "응 미안",
    "",
    "[서하]",
    "괜찮아.",
    "",
    "[나]",
    "바다 또 가자",
    "",
  ].join("\n");
  await page.getByTestId("import-file").setInputFiles({
    name: "서하_2026-12-14.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(txt),
  });
  await expect(dialog.getByText("서하_2026-12-14.txt")).toBeVisible();
  await dialog.getByRole("button", { name: "다음" }).click();

  // ② 확인: 읽은 양과 예상 비용
  await expect(dialog.getByText("확인", { exact: true })).toBeVisible();
  await expect(dialog.locator(".it-stat b")).toHaveText(["1", "4", /\d+/]);
  await expect(dialog.getByText(/^\$0\.\d\d|\$0\.01 미만/)).toBeVisible();
  await dialog.getByRole("button", { name: "분석하기" }).click();

  // ③ 결과 초안: AI에게 이 앱의 이름으로 대화를 보냈다
  await expect(dialog.getByText("결과 초안")).toBeVisible();
  const body = sent[0]?.postData() ?? "";
  expect(body).toContain("서하: 왔어? 오늘 좀 늦었네.");
  expect(body).toContain("나: 바다 또 가자");
  await dialog
    .getByRole("textbox", { name: "지금까지의 이야기 1번째 줄 고치기" })
    .fill("둘이 강릉 바다에 다녀왔다");
  await dialog.getByRole("button", { name: "빼기" }).nth(2).click();
  await expect(dialog.getByRole("button", { name: "되살리기" })).toHaveCount(1);
  await dialog.getByRole("radio", { name: "바꾸기" }).click();
  await expect(dialog.getByText("지금 적힌 관계·이야기를 지우고 이걸로 바꿔요")).toBeVisible();
  await dialog.getByRole("radio", { name: "덧붙이기" }).click();
  await dialog.getByRole("button", { name: "페어에 넣기" }).click();

  // 넣으면 바로 저장되고, 안내가 뜬다
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByText("이야기 1줄을 덧붙였어요. 서하 프로필에도 제안을 넣었어요."),
  ).toBeVisible();
  await expect(page.getByRole("textbox", { name: "지금까지의 이야기" })).toHaveValue(
    /둘이 강릉 바다에 다녀왔다$/,
  );
  await expect(page.getByRole("textbox", { name: "관계·지금 상황" })).toHaveValue(
    /석 달 된 연인이다$/,
  );
  await expect(page.getByRole("button", { name: "저장" })).toBeDisabled();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "지금까지의 이야기" })).toHaveValue(
    /둘이 강릉 바다에 다녀왔다$/,
  );
});
