"use client";

import Link from "next/link";
import { useMemo, type CSSProperties, type Ref } from "react";

import { useQuery } from "@tanstack/react-query";

import Button from "@/components/ui/Button";
import { ChevronsUpDownIcon, CrownFilledIcon } from "@/components/ui/icon";

import { getProjectActivity, getProjectListItems } from "@/features/projects/api/projects";
import { getActivityLevel } from "@/features/projects/utils/activityMosaic";

import { cn } from "@/lib/cn";
import { toDateKey } from "@/lib/date";
import { projectColorVar } from "@/lib/projectPalette";
import { getProjectDetailPath } from "@/lib/projectRoutes";
import { projectQueryKeys } from "@/lib/queryKeys";

import type { Project } from "@/features/projects/types/project";

/** ⇅ 읽는 이름 · 툴팁 (CMP-MainCard 「접근성 · 문구」) */
export const MAIN_SWITCH_LABEL = "메인 프로젝트 바꾸기";

const DAYS = 12;

type Piece = { date: string; tone: "empty" | "light" | "full" };

// 진행률은 목록 항목에서 계산된 값을 쓴다 (프로젝트 목록과 같은 캐시)
function useProgress(projectId: number) {
  const { data: items = [] } = useQuery({
    queryKey: [...projectQueryKeys.all, "list"],
    queryFn: getProjectListItems,
  });

  return items.find((item) => item.id === projectId)?.progress ?? 0;
}

// 최근 12일 조각 · 오늘 · 이번 주(월요일부터) 조각 수
function useMainActivity(projectId: number) {
  const { data: activity = {} } = useQuery({
    queryKey: projectQueryKeys.activity,
    queryFn: getProjectActivity,
  });

  return useMemo(() => {
    const counts = new Map((activity[projectId] ?? []).map((day) => [day.date, day.count]));
    const today = new Date();
    const at = (offset: number) =>
      toDateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset));
    const pieces: Piece[] = Array.from({ length: DAYS }, (_, index) => {
      const date = at(DAYS - 1 - index);
      const level = getActivityLevel(counts.get(date) ?? 0);
      // 색 3단계(프로젝트 색): 빈 날 · 1–2단계 · 3단계 이상 (CMP-MainCard 「조각」)
      return { date, tone: level === 0 ? "empty" : level <= 2 ? "light" : "full" };
    });
    const sinceMonday = (today.getDay() + 6) % 7;
    let week = 0;

    for (let offset = 0; offset <= sinceMonday; offset += 1) {
      week += counts.get(at(offset)) ?? 0;
    }

    return { pieces, today: counts.get(at(0)) ?? 0, week };
  }, [activity, projectId]);
}

const pieceClassName: Record<Piece["tone"], string> = {
  empty: "bg-[var(--main-tint)]",
  light: "bg-[var(--main-line)]",
  full: "bg-[var(--main-color)]",
};

const colorStyle = (project: Project) =>
  ({
    "--main-color": projectColorVar(project.color),
    "--main-tint": projectColorVar(project.color, "tint"),
    "--main-line": projectColorVar(project.color, "line"),
  }) as CSSProperties;

type MainProjectCardProps = {
  project: Project;
  /** ⇅ 프로젝트 전환 창이 열려 있는지 (열린 동안 ⇅ 바탕 --nav-hover) */
  isSwitcherOpen: boolean;
  onToggleSwitcher: () => void;
  /** 전환 창(웹 팝오버)을 붙일 기준: 제목 줄 · 한 줄 카드 */
  anchorRef: Ref<HTMLDivElement>;
  /** 카드를 누른 뒤 (☰ 드로어 닫기) */
  onNavigate?: () => void;
};

/**
 * 사이드바 맨 아래 메인 프로젝트 카드 (CMP-MainCard). 메인이 없으면 부르지 않는다(자리 없음).
 *
 * 펼침: 제목 줄 28(「메인 프로젝트」 12 회색 + ⇅ xs 28 · 위 20 · 좌우 12 / 4) → 사이 4 → 카드(폭 가득 · 안쪽 12 · 사이 8 · 모서리 12 ·
 * --surface + --sh-panel) 안에 이름 14/20 600 두 줄 · 최근 12일 조각(사이 3 · 정사각 · 모서리 2) · 「오늘 n · 이번 주 n조각」 + % 12 굵게.
 * 화면 높이 680 이하는 한 줄 44(왕관 16 · 이름 한 줄 · % · ⇅). 카드 · 한 줄을 누르면 메인 디테일.
 *
 * @example
 * <MainProjectCard project={main} isSwitcherOpen={open} onToggleSwitcher={toggle} anchorRef={ref} />
 */
export default function MainProjectCard({
  project,
  isSwitcherOpen,
  onToggleSwitcher,
  anchorRef,
  onNavigate,
}: MainProjectCardProps) {
  const { pieces, today, week } = useMainActivity(project.id);
  const progress = useProgress(project.id);
  const href = getProjectDetailPath(project.id);
  const readName = `${project.name} · 진행률 ${progress}%`;
  const switchButton = (
    <Button
      variant="ghostNav"
      size="xs"
      iconOnly
      aria-label={MAIN_SWITCH_LABEL}
      tip={MAIN_SWITCH_LABEL}
      aria-haspopup="dialog"
      aria-expanded={isSwitcherOpen}
      onClick={onToggleSwitcher}
    >
      <ChevronsUpDownIcon size={16} aria-hidden />
    </Button>
  );

  return (
    <div ref={anchorRef} style={colorStyle(project)}>
      {/* 펼침 (화면 높이 680 초과) */}
      <div className="flex h-7 items-center gap-1.5 pr-1 pl-3 text-xs text-[var(--t3)] short:hidden">
        <span className="flex-1">메인 프로젝트</span>
        {switchButton}
      </div>
      <Link
        href={href}
        aria-label={readName}
        onClick={onNavigate}
        className="main-card kit-focus mt-1 flex flex-col gap-2 rounded-[var(--radius-md)] bg-[var(--surface)] p-3 shadow-[var(--sh-panel)] transition-shadow duration-120 short:hidden"
      >
        <span className="line-clamp-2 text-sm font-semibold text-[var(--text)]">
          {project.name}
        </span>
        <span aria-hidden className="mt-0.5 grid grid-cols-12 gap-0.75">
          {pieces.map((piece) => (
            <i
              key={piece.date}
              className={cn(
                "block aspect-square rounded-[var(--radius-tile)]",
                pieceClassName[piece.tone],
              )}
            />
          ))}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-[var(--t3)]">
          <span className="flex-1">
            오늘 {today} · 이번 주 {week}조각
          </span>
          <b className="font-semibold text-[var(--text)]">{progress}%</b>
        </span>
      </Link>

      {/* 화면 높이 680 이하: 한 줄 44 · 제목 줄 없음 */}
      <div className="main-card relative hidden h-11 items-center gap-2 rounded-[var(--radius-md)] bg-[var(--surface)] pr-1.5 pl-3 shadow-[var(--sh-panel)] transition-shadow duration-120 short:flex">
        <Link
          href={href}
          aria-label={readName}
          onClick={onNavigate}
          className="kit-focus flex min-w-0 flex-1 items-center gap-2 self-stretch rounded-[var(--radius-md)] after:absolute after:inset-0 after:content-['']"
        >
          <CrownFilledIcon size={16} style={{ color: "var(--main-color)" }} />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--text)]">
            {project.name}
          </span>
          <b className="text-xs font-semibold text-[var(--text)]">{progress}%</b>
        </Link>
        <span className="relative z-10 flex">{switchButton}</span>
      </div>
    </div>
  );
}

/**
 * 접힘 64 막대의 메인 칸 (CMP-MainCard 「접힘 칸」). 폭 36 · 위 7 아래 6 · 사이 6 · 모서리 8 · 왕관 16 + 진행 막대 22 × 4(모서리 2).
 * 누르면 메인 디테일 · 오른쪽 툴팁 「메인 프로젝트: 이름」.
 *
 * @example
 * <MainProjectRailCell project={main} />
 */
export function MainProjectRailCell({ project }: { project: Project }) {
  const label = `메인 프로젝트: ${project.name}`;
  const progress = useProgress(project.id);

  return (
    <Link
      href={getProjectDetailPath(project.id)}
      aria-label={label}
      data-tip={label}
      data-tip-side="right"
      style={colorStyle(project)}
      className="main-card kit-focus flex w-9 shrink-0 flex-col items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--surface)] pt-1.75 pb-1.5 shadow-[var(--sh-panel)] transition-shadow duration-120"
    >
      <CrownFilledIcon size={16} style={{ color: "var(--main-color)" }} />
      <span className="block h-1 w-5.5 overflow-hidden rounded-[var(--radius-tile)] bg-[var(--main-line)]">
        <i className="block h-full bg-[var(--main-color)]" style={{ width: `${progress}%` }} />
      </span>
    </Link>
  );
}
