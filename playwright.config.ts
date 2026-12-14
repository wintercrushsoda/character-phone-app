import { defineConfig } from "@playwright/test";

/**
 * 브라우저 테스트. 두 입구를 각각 띄워서 확인한다.
 * - server: ② 내 서버 빌드(dist/)를 Worker와 함께 실행
 * - quick:  ① 바로 쓰기 빌드(dist-quick/index.html 한 파일)
 * 먼저 npm run build를 해 둬야 한다.
 */
const chromium = process.env.PW_CHROMIUM_PATH;
/** 브라우저 테스트에서만 쓰는 설치 비밀번호 (tests/e2e/server.spec.ts의 PASSWORD와 같게) */
const E2E_INSTALL_PASSWORD = "e2e-install-password";

export default defineConfig({
  testDir: "tests/e2e",
  use: {
    launchOptions: chromium ? { executablePath: chromium } : {},
  },
  projects: [
    { name: "server", use: { baseURL: "http://localhost:4173" }, testMatch: /server\.spec\.ts/ },
    { name: "quick", use: { baseURL: "http://localhost:4174" }, testMatch: /quick\.spec\.ts/ },
  ],
  webServer: [
    {
      // 시험용 설치 비밀번호를 빌드 결과 옆에 두고 띄운다 (진짜 비밀번호가 아님)
      // 지난 시험에서 남은 서버 저장소는 지우고 시작한다 (매번 같은 조건)
      command: `node -e "const fs=require('fs');fs.rmSync('.wrangler/state/v3/do',{recursive:true,force:true});fs.writeFileSync('dist/character_phone/.dev.vars','INSTALL_PASSWORD=${E2E_INSTALL_PASSWORD}\\n')" && npx vite preview --port 4173 --strictPort`,
      port: 4173,
    },
    {
      command: "npx vite preview --mode quick --outDir dist-quick --port 4174 --strictPort",
      port: 4174,
    },
  ],
});
