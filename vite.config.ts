import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

/** 앱 버전 = git 커밋 앞 7글자. git이 없는 곳에서 빌드하면 "dev" (진단 정보 D-07·새 버전 알림 D-08) */
function appVersion(): string {
  try {
    return execSync("git rev-parse --short=7 HEAD", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
  } catch {
    return "dev";
  }
}

/**
 * ① 바로 쓰기 정리 (S-06, 결정 0037). 서버가 없으니
 * - 설치 정보 줄(`/api/install/manifest`)을 뺀다. 공개 주소에서 없는 주소를 계속 찾지 않게.
 * - 서비스 워커(`sw.js`)를 빼고 내보낸다. 바로 쓰기는 등록하지 않는다(app/install/offline.ts).
 */
function quickTidy(): Plugin {
  return {
    name: "quick-tidy",
    transformIndexHtml: (html) =>
      html
        .replace(/\n\s*<!-- 홈 화면 설치 .*-->/, "")
        .replace(/\n\s*<link rel="manifest"[^>]*>/, "")
        // 바로 쓰기는 GitHub Pages 하위 주소에서 열려서 아이콘 주소를 상대 주소로 (public/icons는 그대로 복사된다)
        .replaceAll('href="/icons/', 'href="icons/'),
    writeBundle: (opts) => rmSync(`${opts.dir}/sw.js`, { force: true }),
  };
}

const src = (p: string) => fileURLToPath(new URL(`./src/${p}`, import.meta.url));

/**
 * 빌드는 두 가지다.
 * - 기본: ② 내 서버용. 화면 + Worker → dist/
 * - --mode quick: ① 바로 쓰기용. 서버 없이 index.html 한 파일 → dist-quick/
 */
export default defineConfig(({ mode }) => {
  const quick = mode === "quick";
  return {
    define: {
      __APP_VERSION__: JSON.stringify(appVersion()),
      __APP_BUILT_AT__: JSON.stringify(new Date().toISOString().slice(0, 10)),
    },
    plugins: quick ? [react(), viteSingleFile(), quickTidy()] : [react(), cloudflare()],
    resolve: {
      alias: {
        "@core": src("core"),
        "@app": src("app"),
        "@worker": src("worker"),
        "@personal": src("personal/index.ts"),
      },
    },
    build: quick ? { outDir: "dist-quick", emptyOutDir: true } : undefined,
  };
});
