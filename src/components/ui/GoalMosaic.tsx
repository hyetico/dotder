import { cn } from "@/lib/cn";

import type { CSSProperties } from "react";

/** 판 · 칸 색 갈래: 할 일(목표 계획) · 진행 중 · 완료 */
export type GoalMosaicTone = "todo" | "doing" | "done";

/** 태스크 상태별 개수 */
export type GoalMosaicCounts = {
  done: number;
  doing: number;
  todo: number;
};

type GoalMosaicProps = {
  counts: GoalMosaicCounts;
  /** 목표 상태 색. 판 바탕 = 파스텔, 칸 = 진한 색 */
  tone: GoalMosaicTone;
  /**
   * grid: 목록 줄 왼쪽 정사각 판 (lg 56 · 패딩 7 / compact 모바일 40 · 태블릿 44 · 패딩 5).
   * strip: 목표 상세 드로어의 칸 한 줄 (칸 14 · 간격 4 · 판 없음 · 태스크마다 한 칸, 넘치면 줄바꿈).
   */
  variant?: "grid" | "strip";
  /** sm: 일정 줄 작은 것 18 · 늘 2×2 · 칸 6 · 간격 2 · 패딩 2 (CHANGES-1201 M-21). 칸은 태스크 비율 */
  size?: "lg" | "compact" | "sm";
  className?: string;
};

type Cell = "done" | "doing" | "todo" | "empty";

const GRID_MAX = 16;

const TONE_VAR: Record<GoalMosaicTone, { strong: string; bg: string }> = {
  todo: { strong: "var(--state-todo)", bg: "var(--state-todo-bg)" },
  doing: { strong: "var(--state-doing)", bg: "var(--state-doing-bg)" },
  done: { strong: "var(--state-done)", bg: "var(--state-done-bg)" },
};

const mix = (percent: number) =>
  `color-mix(in srgb, var(--mosaic-strong) ${percent}%, transparent)`;

// 완료 = 채움 · 진행 중 = 테두리 1.5 + 25% · 할 일 = 22% · 남는 칸 = 7% (CHANGES-1201 H-2)
const CELL_STYLE: Record<Cell, CSSProperties> = {
  done: { background: "var(--mosaic-strong)" },
  doing: { background: mix(25), border: "1.5px solid var(--mosaic-strong)" },
  todo: { background: mix(22) },
  empty: { background: mix(7) },
};

/**
 * 태스크 상태별 개수를 읽기 글로 바꾼다. 0인 항목은 빼고, 태스크가 없으면 「태스크 없음」.
 *
 * @example
 * goalMosaicLabel({ done: 2, doing: 1, todo: 1 }) // "태스크 4개 중 완료 2, 진행 중 1, 할 일 1"
 */
export function goalMosaicLabel({ done, doing, todo }: GoalMosaicCounts) {
  const total = done + doing + todo;
  if (total === 0) {
    return "태스크 없음";
  }
  const parts = [
    done ? `완료 ${done}` : "",
    doing ? `진행 중 ${doing}` : "",
    todo ? `할 일 ${todo}` : "",
  ].filter(Boolean);
  return `태스크 ${total}개 중 ${parts.join(", ")}`;
}

/** n칸에 비율로 나눈다 (큰 나머지 순으로 남은 칸을 준다) */
function scaleTo({ done, doing, todo }: GoalMosaicCounts, size: number): GoalMosaicCounts {
  const total = done + doing + todo;
  const raw = [done, doing, todo].map((count) => (count / total) * size);
  const base = raw.map(Math.floor);
  let left = size - base.reduce((sum, value) => sum + value, 0);
  const order = raw
    .map((value, index) => ({ index, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest);
  for (const { index } of order) {
    if (left <= 0) break;
    base[index] += 1;
    left -= 1;
  }
  return { done: base[0], doing: base[1], todo: base[2] };
}

/** 칸 목록과 한 줄 칸 수: 2×2 → 3×3 → 4×4 (작은 것은 늘 2×2 비율). 순서는 완료 → 진행 중 → 할 일 → 빈 칸 */
function buildGrid(counts: GoalMosaicCounts, isSmall: boolean) {
  const total = counts.done + counts.doing + counts.todo;
  if (isSmall) {
    const cells = total ? listCells(scaleTo(counts, 4)) : [];
    while (cells.length < 4) cells.push("empty");
    return { side: 2, cells };
  }
  const side = total <= 4 ? 2 : total <= 9 ? 3 : 4;
  const shown = total > GRID_MAX ? scaleTo(counts, GRID_MAX) : counts;
  const cells = listCells(shown);
  while (cells.length < side * side) cells.push("empty");
  return { side, cells };
}

const listCells = ({ done, doing, todo }: GoalMosaicCounts): Cell[] => [
  ...Array<Cell>(done).fill("done"),
  ...Array<Cell>(doing).fill("doing"),
  ...Array<Cell>(todo).fill("todo"),
];

/**
 * 목표 모자이크 (Components 「GoalMosaic」 · CHANGES-1201 H-2). 칸 하나 = 태스크 하나.
 * 판 바탕은 목표 상태 파스텔, 칸은 상태 진한 색으로 완료 · 진행 중 · 할 일을 나눈다.
 * 칸 모서리 3 · 간격 3 · 판 모서리 12. 화면 읽기에는 `aria-label` 한 줄로 읽힌다.
 *
 * @example
 * <GoalMosaic counts={{ done: 2, doing: 1, todo: 1 }} tone="doing" />
 * <GoalMosaic counts={counts} tone="doing" variant="strip" />
 */
export default function GoalMosaic({
  counts,
  tone,
  variant = "grid",
  size = "lg",
  className,
}: GoalMosaicProps) {
  const style = { "--mosaic-strong": TONE_VAR[tone].strong } as CSSProperties;
  const label = goalMosaicLabel(counts);

  if (variant === "strip") {
    return (
      <span
        role="img"
        aria-label={label}
        style={style}
        className={cn("flex flex-wrap gap-1", className)}
      >
        {listCells(counts).map((cell, index) => (
          <i
            key={index}
            style={CELL_STYLE[cell]}
            className="box-border size-3.5 rounded-[var(--radius-bar)]"
          />
        ))}
      </span>
    );
  }

  const isSmall = size === "sm";
  const { side, cells } = buildGrid(counts, isSmall);

  return (
    <span
      role="img"
      aria-label={label}
      style={{
        ...style,
        background: TONE_VAR[tone].bg,
        gridTemplateColumns: `repeat(${side}, 1fr)`,
      }}
      className={cn(
        "box-border grid shrink-0",
        // 작은 것: 판 모서리 6 · 칸 모서리 2 (문서 5 · 1.5는 토큰이 없어 가장 가까운 값)
        isSmall
          ? "size-4.5 gap-0.5 rounded-[var(--radius-xs)] p-0.5"
          : cn(
              "gap-0.75 rounded-[var(--radius-md)]",
              size === "lg" ? "size-14 p-1.75" : "size-10 p-1.25 md:size-11",
            ),
        className,
      )}
    >
      {cells.map((cell, index) => (
        <i
          key={index}
          style={CELL_STYLE[cell]}
          className={cn(
            "box-border",
            isSmall ? "rounded-[var(--radius-tile)]" : "rounded-[var(--radius-bar)]",
          )}
        />
      ))}
    </span>
  );
}
