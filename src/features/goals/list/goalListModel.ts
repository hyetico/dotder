import {
  getDueMarkTone,
  getGoalLateDays,
  type DueMarkTone,
} from "@/features/projects/detail/projectOverviewModel";

import type { GoalMosaicTone } from "@/components/ui/GoalMosaic";
import type { Goal, GoalStatus } from "@/features/goals/types/goal";
import type { ProjectStatus } from "@/features/projects/types/project";
import type { Task } from "@/features/tasks/types/task";

export type GoalStatusFilter = "all" | GoalStatus;
export type GoalSort = "due" | "name" | "updated";

export const GOAL_SORT_LABEL: Record<GoalSort, string> = {
  due: "마감일 빠른 순",
  name: "이름 순",
  updated: "최근 수정 순",
};

/** 목표 상태 → 모자이크 색 갈래 (CHANGES-1201 H-2: 계획 회색 · 진행 중 파랑 · 완료 초록) */
export const GOAL_MOSAIC_TONE: Record<GoalStatus, GoalMosaicTone> = {
  NOT_STARTED: "todo",
  IN_PROGRESS: "doing",
  COMPLETED: "done",
};

/** 모자이크에 넘길 태스크 상태별 개수 */
export const goalMosaicCounts = (stats: GoalStats) => ({
  done: stats.done,
  doing: stats.doing,
  todo: stats.total - stats.done - stats.doing,
});

export type GoalStats = {
  /** 묶인 태스크 수 */
  total: number;
  done: number;
  /** 진행 중 태스크 수 (모자이크 칸) */
  doing: number;
  /** 0–100. 완료한 목표는 100 */
  percent: number;
  /** 마감 지남 일수. 표시하지 않으면 null (진행 중 프로젝트 · 프로젝트 없음일 때만) */
  lateDays: number | null;
  /** 「N일 지남」 색: 진행 중 · 지연 · 프로젝트 없음 빨강 · 계획 · 보류 회색 (CHANGES-1201 M-24) */
  lateTone: DueMarkTone | null;
};

/**
 * 목표의 태스크 진행률 · 마감 지남을 계산한다 (프로토타입 gstat · 상태표 ST-T-02).
 *
 * @param today - `YYYY-MM-DD`
 * @param projectStatus - 목표가 연결된 프로젝트 상태. 프로젝트가 없으면 null
 * @param fallbackDue - 마감이 빈 목표의 「지남」 판단에 쓸 프로젝트 마감
 */
export function getGoalStats(
  goal: Goal,
  tasks: Task[],
  today: string,
  projectStatus: ProjectStatus | null,
  fallbackDue = "",
): GoalStats {
  const own = tasks.filter((task) => task.goalId === goal.id);
  const done = own.filter((task) => task.status === "DONE").length;
  const doing = own.filter((task) => task.status === "IN_PROGRESS").length;
  const isDone = goal.status === "COMPLETED";

  return {
    total: own.length,
    done,
    doing,
    percent: isDone ? 100 : own.length ? Math.round((done / own.length) * 100) : 0,
    lateDays: getGoalLateDays(goal, today, projectStatus, fallbackDue),
    lateTone: getDueMarkTone(projectStatus),
  };
}

/**
 * 상태 · 태그로 거르고 정렬한다 (프로토타입 goalsBlock). 마감 없는 목표는 마감일순에서 뒤.
 *
 * @param tags - 하나라도 겹치면 남긴다. 비면 거르지 않는다
 */
export function selectGoals(
  goals: Goal[],
  { status, tags, sort }: { status: GoalStatusFilter; tags: string[]; sort: GoalSort },
) {
  return goals
    .filter((goal) => status === "all" || goal.status === status)
    .filter((goal) => tags.length === 0 || goal.tags.some((tag) => tags.includes(tag)))
    .sort((a, b) => {
      if (sort === "name") {
        return a.title.localeCompare(b.title, "ko");
      }

      if (sort === "updated") {
        return b.updatedAt.localeCompare(a.updatedAt);
      }

      return (a.endDate || "9").localeCompare(b.endDate || "9");
    });
}
