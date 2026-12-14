import { fileURLToPath } from "node:url";
import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const src = (p: string) => fileURLToPath(new URL(`./src/${p}`, import.meta.url));

/**
 * 빌드는 두 가지다.
 * - 기본: ② 내 서버용. 화면 + Worker → dist/
 * - --mode quick: ① 바로 쓰기용. 서버 없이 index.html 한 파일 → dist-quick/
 */
export default defineConfig(({ mode }) => {
  const quick = mode === "quick";
  return {
    plugins: quick ? [react(), viteSingleFile()] : [react(), cloudflare()],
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
