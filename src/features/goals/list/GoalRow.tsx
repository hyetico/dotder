"use client";

import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import { Tag } from "@/components/ui/Chip";
import GoalMosaic from "@/components/ui/GoalMosaic";
import { CheckIcon, ForwardIcon, TrashIcon } from "@/components/ui/icon";
import { MenuItem, MenuSeparator, MoreMenu } from "@/components/ui/Menu";

import { GOAL_MOSAIC_TONE, goalMosaicCounts } from "@/features/goals/list/goalListModel";
import { formatMonthDot, GOAL_STATUS_BADGE } from "@/features/projects/detail/projectOverviewModel";

import { cn } from "@/lib/cn";

import type { GoalStats } from "@/features/goals/list/goalListModel";
import type { Goal } from "@/features/goals/types/goal";

type GoalRowProps = {
  goal: Goal;
  stats: GoalStats;
  onOpen: () => void;
  onComplete: () => void;
  onDelete: () => void;
  /** 보류 · 완료 프로젝트의 목표 — ⋮ 완료 · 삭제를 막는다 (상태표 ST-T-02) */
  isLocked?: boolean;
  /** 상세 드로어로 연 목표 — 2px 진한 테두리 (CHANGES-1201 D) */
  isSelected?: boolean;
};

/**
 * 목표 줄 (보드 04 · T · M 04 · 프로토타입 goalsBlock).
 * 웹: 카드 16 · 사이 16 — 모자이크 56 | 이름 + 태그 / 큰 % 20/24 + 「태스크 a/b」 | 마감 120 | 상태 96 | 지연 88 | ⋮.
 * 태블릿 · 모바일: 위 선 · 위아래 12 — 모자이크 44 / 40 | 이름 500 + 상태 / % 16 + 「태스크 a/b」 + 「N일 지남」 (이름이 잘려도 숫자는 줄지 않음).
 * 태스크가 없으면 % 대신 「—」(보조색) + 「태스크 없음」 (CHANGES-1201 H-1).
 * 줄을 누르면 상세(04-b), ⋮는 상세 보기 · 완료 · 삭제(04-e).
 */
export default function GoalRow({
  goal,
  stats,
  onOpen,
  onComplete,
  onDelete,
  isLocked = false,
  isSelected = false,
}: GoalRowProps) {
  const badge = GOAL_STATUS_BADGE[goal.status];
  const mosaic = (size: "lg" | "compact") => (
    <GoalMosaic counts={goalMosaicCounts(stats)} tone={GOAL_MOSAIC_TONE[goal.status]} size={size} />
  );
  // 큰 % 는 상태 색이 아니라 기본 글자색. 태스크가 없으면 「—」 보조색
  const percent = (sizeClassName: string) => (
    <strong
      className={cn(
        "shrink-0 font-semibold whitespace-nowrap tabular-nums",
        sizeClassName,
        stats.total ? "text-[var(--text)]" : "text-[var(--t3)]",
      )}
    >
      {stats.total ? `${stats.percent}%` : "—"}
    </strong>
  );
  const taskCount = (
    <span className="shrink-0 text-xs whitespace-nowrap text-[var(--t3)] tabular-nums">
      {stats.total ? `태스크 ${stats.done}/${stats.total}` : "태스크 없음"}
    </span>
  );

  // ⋮ 메뉴: 웹은 줄 끝(호버 때), 태블릿 · 모바일은 늘 보이게 (CHANGES-1204 10장 · 보드 PR-LT/LM-09 · 04)
  const menu = (
    <MoreMenu label={`‘${goal.title}’ 메뉴`} title="목표" size="xs" orientation="vertical">
      {(close) => (
        <>
          <MenuItem
            icon={<ForwardIcon />}
            onSelect={() => {
              close();
              onOpen();
            }}
          >
            상세 보기
          </MenuItem>
          <MenuItem
            icon={<CheckIcon />}
            disabled={isLocked || goal.status === "COMPLETED"}
            onSelect={() => {
              close();
              onComplete();
            }}
          >
            완료
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            danger
            icon={<TrashIcon />}
            disabled={isLocked}
            onSelect={() => {
              close();
              onDelete();
            }}
          >
            삭제
          </MenuItem>
        </>
      )}
    </MoreMenu>
  );

  return (
    <li className="relative">
      {/* 웹 */}
      <Card
        interactive
        selected={isSelected}
        data-list-row
        className="group/row flex items-center gap-4 p-4 max-lg:hidden"
      >
        <button
          type="button"
          data-list-open
          onClick={onOpen}
          aria-label={`‘${goal.title}’ 상세 열기`}
          className="kit-focus absolute inset-0 cursor-pointer rounded-[inherit]"
        />
        {mosaic("lg")}
        <span className="flex min-w-0 flex-1 flex-col gap-2">
          <span className="flex min-w-0 items-center gap-2">
            <strong className="truncate text-sm">{goal.title}</strong>
            {goal.tags.map((tag) => (
              <Tag key={tag}>{tag}</Tag>
            ))}
          </span>
          <span className="flex items-baseline gap-2">
            {percent("text-xl leading-6")}
            {taskCount}
          </span>
        </span>
        <span className="w-30 text-xs text-[var(--t3)]">
          {goal.endDate ? `~ ${formatMonthDot(goal.endDate)}` : ""}
        </span>
        <span className="flex w-24 justify-end">
          <Badge tone={badge.tone} dot>
            {badge.label}
          </Badge>
        </span>
        <span className="flex w-22 justify-end">
          {stats.lateDays != null ? <Badge tone="bad">{stats.lateDays}일 지남</Badge> : null}
        </span>
        {/* ⋮는 웹에서 호버 · 초점 · 메뉴 열림 때만 (태스크 줄과 같게) */}
        <span className="relative z-10 transition-opacity duration-120 lg:opacity-0 lg:group-focus-within/row:opacity-100 lg:group-hover/row:opacity-100 lg:has-[[aria-expanded=true]]:opacity-100">
          {menu}
        </span>
      </Card>

      {/* 태블릿 · 모바일 */}
      <div className="flex items-center gap-2 border-t border-[var(--divider)] lg:hidden">
        <button
          type="button"
          data-list-row
          data-list-open
          onClick={onOpen}
          className="kit-focus flex min-w-0 flex-1 cursor-pointer items-start gap-3 py-3 text-left transition-colors duration-120 hover:bg-[var(--s2)]"
        >
          {mosaic("compact")}
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="flex w-full items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{goal.title}</span>
              <Badge tone={badge.tone} dot>
                {badge.label}
              </Badge>
            </span>
            <span className="flex w-full items-baseline gap-2">
              {percent("text-base leading-6")}
              {taskCount}
              {stats.lateDays != null ? <Badge tone="bad">{stats.lateDays}일 지남</Badge> : null}
            </span>
          </span>
        </button>
        <span className="shrink-0">{menu}</span>
      </div>
    </li>
  );
}
