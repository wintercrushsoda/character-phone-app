import { describe, expect, it } from "vitest";
import { checkImport, findImports } from "./check-boundaries.mjs";

const ok = (file, spec, isDir) => expect(checkImport(file, spec, isDir)).toBeNull();
const bad = (file, spec, isDir) => expect(checkImport(file, spec, isDir)).not.toBeNull();

describe("의존 방향", () => {
  it("core는 다른 층과 react를 쓸 수 없다", () => {
    bad("core/budget/budget.ts", "@app/backend");
    bad("core/budget/budget.ts", "@worker/objects");
    bad("core/ai/models.ts", "react");
  });
  it("app과 worker는 서로 쓸 수 없다", () => {
    bad("app/App.tsx", "@worker/objects");
    bad("worker/index.ts", "@app/backend");
  });
  it("app과 worker는 core를 쓸 수 있다", () => {
    ok("app/App.tsx", "@core/budget");
    ok("worker/index.ts", "@core/budget");
  });
  it("상대 경로로 다른 층에 들어갈 수 없다", () => {
    bad("app/App.tsx", "../worker/env");
  });
});

describe("폴더 입구", () => {
  it("입구(index.ts)로는 가져올 수 있다", () => {
    ok("app/screens/chat/ChatScreen.tsx", "@app/ui");
  });
  it("안쪽 파일을 직접 가져올 수 없다", () => {
    bad("app/App.tsx", "@app/backend/local");
  });
  it("상대 경로로 다른 폴더에 들어갈 수 없다", () => {
    bad("app/screens/chat/ChatScreen.tsx", "../../ui/Button");
  });
  it("같은 폴더 안의 상대 경로는 된다", () => {
    ok("app/backend/local/index.ts", "../types");
    ok("app/backend/index.ts", "./local", () => true);
    ok("worker/index.ts", "./env");
  });
  it("층 바로 아래 파일이 상대 경로로 폴더 안에 들어갈 수 없다", () => {
    bad("app/App.tsx", "./backend", () => true);
  });
});

describe("findImports", () => {
  it("여러 형태의 import를 찾는다", () => {
    const code = [
      'import { a } from "./a";',
      'import type { B } from "@core/types";',
      'export { c } from "./c";',
      'const d = await import("./d");',
      'import "./e.css";',
    ].join("\n");
    expect(findImports(code)).toEqual(["./a", "@core/types", "./c", "./d", "./e.css"]);
  });
});
