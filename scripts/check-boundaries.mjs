// 폴더 규칙 자동 검사 (docs/ARCHITECTURE.md 4장 규칙 1·2)
//
// 1. 의존 방향: core는 아무 층도 모른다. app과 worker는 서로 모른다.
// 2. 폴더 입구: 다른 폴더는 `@app/backend`처럼 입구(index.ts)로만 가져다 쓴다.
//    `@app/backend/local`처럼 안쪽 파일을 직접 가져오거나, `../../ui/Button`처럼
//    상대 경로로 다른 폴더에 들어가면 안 된다.
//
// 실행: npm run boundaries

import { readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "src");

/** 층마다 가져다 쓰면 안 되는 것 */
const FORBIDDEN = {
  core: ["@app", "@worker", "@personal", "react", "react-dom", "cloudflare:"],
  app: ["@worker", "cloudflare:"],
  worker: ["@app", "@personal", "react", "react-dom"],
  personal: ["@worker", "cloudflare:"],
  sw: ["@app", "@worker", "@personal", "react", "react-dom"],
  // 내 앱: 화면 부품(@app)과 데이터 모양(@core)만 쓴다
  "custom-apps": ["@worker", "@personal", "cloudflare:"],
};

const ALIASES = { "@core": "core", "@app": "app", "@worker": "worker" };

/** src 기준 경로 → { layer, module }. 층 바로 아래 파일은 module이 "(root)" */
export function locate(srcRelPath, isDir = false) {
  const parts = srcRelPath.split(/[\\/]/).filter(Boolean);
  const layer = parts[0] ?? "";
  if (isDir) return { layer, module: parts[1] ?? "(root)" };
  return { layer, module: parts.length > 2 ? (parts[1] ?? "(root)") : "(root)" };
}

const startsWithName = (spec, name) =>
  name.endsWith(":") ? spec.startsWith(name) : spec === name || spec.startsWith(`${name}/`);

/**
 * import 하나를 검사한다. 문제가 없으면 null, 있으면 설명을 돌려준다.
 * @param fileRel  src 기준 파일 경로 (예: "app/screens/chat/ChatScreen.tsx")
 * @param spec     import 문자열 (예: "@app/ui", "./parts/Bubble")
 * @param isDir    상대 경로가 가리키는 곳이 폴더인지 알려 주는 함수 (테스트에서 바꿔 끼운다)
 */
export function checkImport(fileRel, spec, isDir = () => false) {
  const from = locate(fileRel);

  for (const banned of FORBIDDEN[from.layer] ?? []) {
    if (startsWithName(spec, banned)) return `${from.layer}는 ${banned}를 가져다 쓸 수 없어요`;
  }

  for (const [alias, layer] of Object.entries(ALIASES)) {
    if (!startsWithName(spec, alias)) continue;
    const rest = spec
      .slice(alias.length + 1)
      .split("/")
      .filter(Boolean);
    if (rest.length === 0) return `${alias} 뒤에 폴더 이름이 필요해요 (예: ${alias}/budget)`;
    if (rest.length > 1) return `${spec} 대신 입구 ${alias}/${rest[0]} 로 가져오세요`;
    if (from.layer === layer && from.module === rest[0])
      return `같은 폴더 안에서는 ${spec} 대신 상대 경로(./)를 쓰세요`;
    return null;
  }

  if (spec.startsWith(".")) {
    const target = relative(SRC, resolve(SRC, dirname(fileRel), spec));
    if (target.startsWith("..")) return `${spec}는 src 밖을 가리켜요`;
    const to = locate(target, isDir(target));
    if (to.layer !== from.layer) return `${spec}는 다른 층(${to.layer})으로 들어가요`;
    if (to.module !== from.module)
      return `${spec}는 다른 폴더(${to.module})로 들어가요. @${to.layer}/${to.module} 입구를 쓰세요`;
  }
  return null;
}

const IMPORT_RE =
  /(?:^|[\s;])(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\sfrom\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;

export function findImports(code) {
  return [...code.matchAll(IMPORT_RE)].map((m) => m[1] ?? m[2]).filter(Boolean);
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return walk(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

function isDirOnDisk(srcRel) {
  try {
    return statSync(join(SRC, srcRel)).isDirectory();
  } catch {
    return false;
  }
}

async function main() {
  const { readFileSync } = await import("node:fs");
  const problems = [];
  for (const file of walk(SRC)) {
    const fileRel = relative(SRC, file).split(sep).join("/");
    for (const spec of findImports(readFileSync(file, "utf8"))) {
      const problem = checkImport(fileRel, spec, isDirOnDisk);
      if (problem) problems.push(`src/${fileRel}: "${spec}" → ${problem}`);
    }
  }
  if (problems.length) {
    console.error(`폴더 규칙 위반 ${problems.length}건\n${problems.join("\n")}`);
    process.exit(1);
  }
  console.log("폴더 규칙 통과");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
