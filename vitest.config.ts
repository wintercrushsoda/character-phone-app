import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const src = (p: string) => fileURLToPath(new URL(`./src/${p}`, import.meta.url));

// 단위 테스트는 각 파일 옆의 *.test.ts. 브라우저 테스트(tests/e2e)는 Playwright가 따로 돌린다.
export default defineConfig({
  resolve: {
    alias: {
      "@core": src("core"),
      "@app": src("app"),
      "@worker": src("worker"),
      "@personal": src("personal/index.ts"),
      // 서버 저장소 클래스가 쓰는 Cloudflare 전용 모듈을 테스트에서는 가짜로 바꾼다
      "cloudflare:workers": fileURLToPath(
        new URL("./tests/stubs/cloudflare-workers.ts", import.meta.url),
      ),
    },
  },
  test: {
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "scripts/**/*.test.mjs"],
  },
});
