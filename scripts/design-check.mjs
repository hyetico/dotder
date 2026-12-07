/**
 * develop 대비 src/app/globals.css 의 CSS 변수(--로 시작)가 새로 생기거나 값이 바뀌었는지 검사한다.
 *
 * 색 · 간격 · 글자 크기 토큰은 디자인 기준(design/boards/ · design/boards/docs/)에서만 정한다 (CLAUDE.md
 * 「디자인 기준 밖 구현 금지」). 하나라도 생기거나 바뀌면 목록을 보여 주고 1로 끝난다.
 * 디자인 문서가 새로 만들어도 된다고 한 토큰은 `ALLOWED_NEW`에 이름을 적어 통과시킨다.
 * 디자인 문서가 값을 바꾼 토큰은 `ALLOWED_CHANGED`에 이름과 새 값(라이트 · 다크)을 적어 통과시킨다.
 * 지워진 변수는 알려 주기만 한다.
 *
 * 비교 기준은 `DESIGN_CHECK_BASE`(기본 develop, 없으면 origin/develop).
 *
 * @example
 * npm run design:check
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const FILE = "src/app/globals.css";

// 디자인 문서가 값을 바꾼 토큰 (이름 → 허용하는 새 값). 적힌 값과 다르면 실패.
const ALLOWED_CHANGED = new Map([
  // MSG-1207k A안 · Components ① · Layout 「바탕 · 패널」: 라이트 패널에도 가는 선 (다크 값 그대로)
  ["--panel-line", new Set(["#e2e5e7", "#262a30"])],
  // MSG-1207b 3 · Components ① --tour-ring: 코치마크 테두리를 프로젝트 퍼플로 (라이트 · 다크)
  ["--tour-ring", new Set(["#8b55b2", "#ae88c9"])],
  // CHANGES-2026-12-06-panel · 이름 --panel 은 떠 있는 패널 바탕으로 쓴다 (예전 태스크 묶음 값은 --task-panel 로 옮김)
  ["--panel", new Set(["#fff", "#16181c"])],
]);

// 디자인 문서가 새로 만들어도 된다고 한 토큰만 (이름 기준 · 라이트 · 다크 모두). 그 밖의 새 토큰은 실패.
const ALLOWED_NEW = new Set([
  // CHANGES-2026-12-06-panel · 떠 있는 패널 · 사이드바 전용 호버 (Components ① 색 · 그림자)
  "--canvas",
  "--panel",
  "--panel-line",
  "--nav-hover",
  "--sh-panel",
  // MSG-1207c · 사이드바 · 드로어 메뉴 아이콘 (Components ① 색 --nav-icon)
  "--nav-icon",
  // 예전 태스크 목록 「판」 --panel(#eef0f3 · #22262b)이 새 --panel과 겹쳐 이름만 바꿈 (값 그대로)
  "--task-panel",
  // CHANGES-1201 B · 메모 「추가한 것」 라벨 · 테두리 없는 카드 그림자
  "--label-task-bg",
  "--label-task-fg",
  "--label-goal-bg",
  "--label-goal-fg",
  "--shadow-soft",
  // CHANGES-1201 C · 태스크 보드 「태스크 추가」 점선
  "--line-dashed-add",
  // CHANGES-1201 H · 상태 진한 색 · 파스텔 바탕 · 머리 글자색 (목표 모자이크 · 태스크 보드 열)
  "--state-todo",
  "--state-doing",
  "--state-done",
  "--state-todo-bg",
  "--state-doing-bg",
  "--state-done-bg",
  "--state-todo-fg",
  "--state-doing-fg",
  "--state-done-fg",
  // CHANGES-1201 H-4 · 태스크 보드 열 그림자
  "--shadow-col",
  // CHANGES-1201 L-1 · 태스크 목록 묶음 판 / K-8 · L-3 · 메모지 바탕
  "--panel",
  "--memo-bg",
]);

function git(args) {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
}

function resolveBase() {
  const candidates = [process.env.DESIGN_CHECK_BASE, "develop", "origin/develop"].filter(Boolean);
  for (const ref of candidates) {
    try {
      git(["rev-parse", "--verify", `${ref}^{commit}`]);
      return ref;
    } catch {
      // 다음 후보
    }
  }
  throw new Error(`비교할 브랜치를 찾지 못했어요: ${candidates.join(", ")}`);
}

/** 블록(선택자 · @media) 경로를 앞에 붙인 「경로 › --이름」 → 값 */
function collectVars(css) {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const vars = new Map();
  const stack = [];
  let buffer = "";
  for (const ch of source) {
    if (ch === "{") {
      stack.push(buffer.trim().replace(/\s+/g, " "));
      buffer = "";
    } else if (ch === "}") {
      readDeclarations(buffer, stack, vars);
      stack.pop();
      buffer = "";
    } else if (ch === ";") {
      readDeclarations(buffer + ";", stack, vars);
      buffer = "";
    } else {
      buffer += ch;
    }
  }
  return vars;
}

function readDeclarations(text, stack, vars) {
  const match = text.trim().match(/^(--[\w-]+)\s*:\s*([\s\S]*?);?$/);
  if (!match) return;
  const base = `${stack.join(" › ")} › ${match[1]}`;
  let key = base;
  for (let n = 2; vars.has(key); n += 1) key = `${base} #${n}`;
  vars.set(key, match[2].trim().replace(/\s+/g, " "));
}

const base = resolveBase();
let before = "";
try {
  before = git(["show", `${base}:${FILE}`]);
} catch {
  before = "";
}
const prev = collectVars(before);
const next = collectVars(readFileSync(FILE, "utf8"));

const varName = (key) =>
  key
    .split(" › ")
    .at(-1)
    .replace(/ #\d+$/, "");
const allowed = [...next].filter(([key]) => !prev.has(key) && ALLOWED_NEW.has(varName(key)));
const added = [...next].filter(([key]) => !prev.has(key) && !ALLOWED_NEW.has(varName(key)));
const isAllowedChange = ([key, value]) => ALLOWED_CHANGED.get(varName(key))?.has(value) ?? false;
const changedAll = [...next].filter(([key, value]) => prev.has(key) && prev.get(key) !== value);
const allowedChanged = changedAll.filter(isAllowedChange);
const changed = changedAll.filter((entry) => !isAllowedChange(entry));
const removed = [...prev].filter(([key]) => !next.has(key));

if (removed.length) {
  console.log(`지워진 변수 ${removed.length}개 (실패 아님):`);
  for (const [key] of removed) console.log(`  - ${key}`);
}

if (allowed.length) {
  console.log(`허용 목록에 있는 새 변수 ${allowed.length}개 (통과):`);
  for (const [key, value] of allowed) console.log(`  + ${key}: ${value}`);
}

if (allowedChanged.length) {
  console.log(`허용 목록에 있는 값 변경 ${allowedChanged.length}개 (통과):`);
  for (const [key, value] of allowedChanged) console.log(`  ~ ${key}: ${prev.get(key)} → ${value}`);
}

if (!added.length && !changed.length) {
  console.log(`design:check 통과 — ${FILE} 변수 변경 없음 (기준 ${base})`);
  process.exit(0);
}

console.error(`design:check 실패 — ${FILE} 변수가 ${base}와 달라요.`);
if (added.length) {
  console.error(`새로 생김 ${added.length}개:`);
  for (const [key, value] of added) console.error(`  + ${key}: ${value}`);
}
if (changed.length) {
  console.error(`값이 바뀜 ${changed.length}개:`);
  for (const [key, value] of changed) console.error(`  ~ ${key}: ${prev.get(key)} → ${value}`);
}
console.error("디자인 기준에 있는 값인지 확인하고, 없으면 「정할 것」으로 올려 주세요.");
process.exit(1);
