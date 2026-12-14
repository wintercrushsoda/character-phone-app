import { expect, type Page } from "@playwright/test";

/** 폰 관리 → 메뉴 → 백업 → 파일로 내보내기. 내려받은 파일 위치를 돌려준다 (D-04) */
export async function exportBackupFile(page: Page, dir: string): Promise<string> {
  await page.getByRole("button", { name: "메뉴" }).click();
  await page.getByRole("button", { name: "백업", exact: true }).click();
  await expect(page.getByRole("heading", { name: "백업" })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "파일로 내보내기" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^character-phone-\d{4}-\d{2}-\d{2}\.cpbackup\.json$/);
  const path = `${dir}/${file.suggestedFilename()}`;
  await file.saveAs(path);
  await expect(page.getByText("백업 파일을 저장했어요")).toBeVisible();
  return path;
}

/** 백업 화면에서 파일을 골라 확인 창까지 */
export async function chooseBackupFile(page: Page, path: string) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "파일 불러오기" }).click();
  await (await chooser).setFiles(path);
}
