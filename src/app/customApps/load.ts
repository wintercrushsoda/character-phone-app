import type { CustomApp, LoadedCustomApp } from "./types";

/**
 * src/custom-apps/ 의 폴더를 모두 읽어 내 앱 목록을 만든다.
 * 폴더를 넣기만 하면 되고, 다른 파일에 등록할 필요가 없다.
 * 이름이 _ 로 시작하는 폴더(예: _연습)는 건너뛴다.
 */
const modules = import.meta.glob<{ default?: CustomApp }>("/src/custom-apps/*/index.tsx", {
  eager: true,
});

export const CUSTOM_APPS: LoadedCustomApp[] = Object.entries(modules)
  .map(([path, mod]) => ({ id: path.split("/").at(-2) ?? "", app: mod.default }))
  .filter(({ id, app }) => {
    if (!id || id.startsWith("_")) return false;
    if (!isApp(app)) {
      console.warn(`[내 앱] ${id} 폴더의 index.tsx 가 앱 모양이 아니라서 건너뛰어요`);
      return false;
    }
    return !app.hidden;
  })
  .map(({ id, app }) => ({ ...(app as CustomApp), id }))
  .sort((a, b) => a.id.localeCompare(b.id));

function isApp(x: unknown): x is CustomApp {
  const a = x as CustomApp | undefined;
  return !!a && typeof a.name === "string" && typeof a.App === "function";
}

/** 홈 화면·주소에서 쓰는 이름표 ("custom:water") */
export type CustomAppKey = `custom:${string}`;
export const customKey = (id: string): CustomAppKey => `custom:${id}`;
export const isCustomKey = (x: string): x is CustomAppKey => x.startsWith("custom:");
export const findCustomApp = (key: string) =>
  CUSTOM_APPS.find((a) => customKey(a.id) === key) ?? null;
