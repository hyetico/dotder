import { getDayDelta, parseDateKey, toDateKey } from "@/lib/date";

import type { BadgeTone } from "@/components/ui/Badge";
import type { Goal, GoalStatus } from "@/features/goals/types/goal";
import type { Project, ProjectStatus } from "@/features/projects/types/project";
import type { ActivityDay } from "@/features/projects/utils/activityMosaic";
import type { Task } from "@/features/tasks/types/task";

/** 일정 카드 보기 단위 (보드 03 「주 · 월 · 전체」) */
export type TimelineScale = "week" | "month" | "all";

export type TimelineRange = { from: string; to: string };

/** 목표 상태 배지 (보드 03 일정 줄 · 04 목표 목록) */
export const GOAL_STATUS_BADGE: Record<GoalStatus, { label: string; tone: BadgeTone }> = {
  NOT_STARTED: { label: "계획", tone: "n" },
  IN_PROGRESS: { label: "진행 중", tone: "info" },
  COMPLETED: { label: "완료", tone: "ok" },
};

const addDays = (key: string, days: number) => {
  const date = parseDateKey(key) ?? new Date();
  date.setDate(date.getDate() + days);
  return toDateKey(date);
};

const monthStart = (key: string, offset = 0) => {
  const date = parseDateKey(key) ?? new Date();
  return toDateKey(new Date(date.getFullYear(), date.getMonth() + offset, 1));
};

const monthEnd = (key: string) => {
  const date = parseDateKey(key) ?? new Date();
  return toDateKey(new Date(date.getFullYear(), date.getMonth() + 1, 0));
};

/** 그 주 일요일 (월요일 시작 주) */
const weekEnd = (key: string) => {
  const date = parseDateKey(key) ?? new Date();
  const day = (date.getDay() + 6) % 7;
  return addDays(key, 6 - day);
};

/**
 * 일정 카드가 보여 줄 기간을 정한다 (프로토타입 ovTab).
 *
 * - 전체: 시작일이 있는 달 1일 ~ 마감일과 오늘 중 늦은 날이 있는 달 끝
 * - 월: 기준일이 있는 달과 그 앞 달 (두 달)
 * - 주: 기준일이 있는 주까지 3주 (월요일 시작)
 *
 * @param focus - 주 · 월의 기준일 `YYYY-MM-DD`. 처음은 마감일, 「오늘로」는 오늘
 */
export function getTimelineRange(
  scale: TimelineScale,
  project: { startDate: string; endDate: string },
  today: string,
  focus: string,
): TimelineRange {
  if (scale === "week") {
    const to = weekEnd(focus);
    return { from: addDays(to, -20), to };
  }

  if (scale === "month") {
    return { from: monthStart(focus, -1), to: monthEnd(focus) };
  }

  const first = project.startDate || project.endDate || today;
  const last = [project.endDate, today].filter(Boolean).sort().at(-1) ?? today;

  return { from: monthStart(first < today ? first : today), to: monthEnd(last) };
}

/**
 * 날짜가 기간 안 어디쯤인지 0–100(%)으로 바꾼다. 기간 밖은 끝에 붙인다.
 *
 * @example
 * getTimelinePercent("2026-09-01", { from: "2026-08-01", to: "2026-11-30" }) // 25.6…
 */
export function getTimelinePercent(date: string, range: TimelineRange) {
  const total = getDayDelta(range.from, range.to);

  if (total <= 0) {
    return 0;
  }

  return Math.min(100, Math.max(0, (getDayDelta(range.from, date) / total) * 100));
}

/** 기간 안 달마다 첫날 (보드 03 「8월 · 9월 …」 · 달 선) */
export function getTimelineMonths(range: TimelineRange) {
  const months: { key: string; label: string }[] = [];
  let cursor = range.from;

  while (cursor <= range.to) {
    const date = parseDateKey(cursor) ?? new Date();
    months.push({ key: cursor, label: `${date.getMonth() + 1}월` });
    cursor = monthStart(cursor, 1);
  }

  return months;
}

/** 기간 첫날부터 7일마다 (보드 03 주 선) */
export function getTimelineWeeks(range: TimelineRange) {
  const weeks: string[] = [];

  for (let cursor = range.from; cursor <= range.to; cursor = addDays(cursor, 7)) {
    weeks.push(cursor);
  }

  return weeks;
}

/**
 * 하루 한 일 수를 막대 높이로 바꾼다 (보드 03 활동 줄 · 4 ~ 21px).
 *
 * @param count - 그날 기록 수 (9는 「9개 이상」)
 */
export function getActivityBarHeight(count: number) {
  return Math.min(count, 9) * 2 + 3;
}

/** 기간 안에서 기록이 있는 날 */
export function getActivityInRange(activity: ActivityDay[], range: TimelineRange) {
  return activity.filter((day) => day.count > 0 && day.date >= range.from && day.date <= range.to);
}

/**
 * 마감 지남 표시를 붙일 수 있는 프로젝트 상태인지 확인한다 (CHANGES-1130 G · 상태표 ST-T-02 · 03).
 *
 * 연결된 프로젝트가 진행 중(지연 포함)이거나 프로젝트가 없을 때만. 계획 · 보류 · 완료 프로젝트 안의 목표 · 태스크는 날짜만 보여 준다.
 *
 * @param projectStatus - 연결된 프로젝트 상태. 프로젝트가 없으면 null
 */
export function canShowDueMark(projectStatus: ProjectStatus | null) {
  return projectStatus == null || projectStatus === "IN_PROGRESS";
}

/**
 * 프로젝트 id → 상태를 찾는 함수를 만든다. 목록 화면에서 목표 · 태스크마다 프로젝트 상태를 볼 때 쓴다.
 *
 * @returns 프로젝트가 없거나(0 · null) 목록에 없으면 null
 */
export function makeProjectStatusLookup(projects: readonly Pick<Project, "id" | "status">[]) {
  const map = new Map(projects.map((project) => [project.id, project.status]));

  return (projectId: number | null | undefined): ProjectStatus | null =>
    projectId ? (map.get(projectId) ?? null) : null;
}

/**
 * 마감이 빈 목표 · 태스크의 「지남」 판단에 쓸 기준 마감을 찾는 함수를 만든다 (CHANGES-1130 L).
 *
 * 태스크 → 목표 마감, 없으면 프로젝트 마감 · 목표 → 프로젝트 마감. 기준도 없으면 빈 글자.
 */
export function makeDueFallbackLookup(
  projects: readonly Pick<Project, "id" | "endDate">[],
  goals: readonly Pick<Goal, "id" | "endDate">[],
) {
  const projectEnd = new Map(projects.map((project) => [project.id, project.endDate]));
  const goalEnd = new Map(goals.map((goal) => [goal.id, goal.endDate]));

  return {
    task: (task: Pick<Task, "projectId" | "goalId">) =>
      (task.goalId ? goalEnd.get(task.goalId) : "") ||
      (task.projectId ? projectEnd.get(task.projectId) : "") ||
      "",
    goal: (goal: Pick<Goal, "projectId">) =>
      (goal.projectId ? projectEnd.get(goal.projectId) : "") || "",
  };
}

/**
 * 태스크 마감 지남 일수 (「n일 지남」). 끝나지 않았고(할 일 포함) 마감이 지났을 때만.
 *
 * 프로젝트가 계획 · 보류 · 완료이면 붙지 않는다 — 목표 안에 있어도 프로젝트 상태를 따른다 (상태표 ST-T-03).
 * 마감이 비어 있으면 `fallbackDue`(목표 · 프로젝트 마감)로 판단한다 (CHANGES-1130 L).
 *
 * @param today - `YYYY-MM-DD`
 * @param projectStatus - 태스크가 연결된 프로젝트 상태. 프로젝트가 없으면 null
 * @param fallbackDue - 마감이 빈 태스크에 쓸 기준 마감 (`makeDueFallbackLookup`)
 * @returns 지난 일수. 표시하지 않으면 null
 */
export function getTaskLateDays(
  task: Pick<Task, "status" | "dueDate">,
  today: string,
  projectStatus: ProjectStatus | null,
  fallbackDue = "",
) {
  const due = task.dueDate || fallbackDue;

  if (!canShowDueMark(projectStatus) || task.status === "DONE" || !due || due >= today) {
    return null;
  }

  return getDayDelta(due, today);
}

/**
 * 목표 마감 지남 일수. 끝나지 않았고(계획 포함) 마감이 지났을 때만.
 *
 * 프로젝트가 계획 · 보류 · 완료이면 붙지 않는다 (상태표 ST-T-02). 마감이 비어 있으면 `fallbackDue`(프로젝트 마감)로 판단한다.
 *
 * @param today - `YYYY-MM-DD`
 * @param projectStatus - 목표가 연결된 프로젝트 상태. 프로젝트가 없으면 null
 * @param fallbackDue - 마감이 빈 목표에 쓸 프로젝트 마감
 * @returns 지난 일수. 표시하지 않으면 null
 */
export function getGoalLateDays(
  goal: Pick<Goal, "status" | "endDate">,
  today: string,
  projectStatus: ProjectStatus | null,
  fallbackDue = "",
) {
  const due = goal.endDate || fallbackDue;

  if (!canShowDueMark(projectStatus) || goal.status === "COMPLETED" || !due || due >= today) {
    return null;
  }

  return getDayDelta(due, today);
}

/**
 * 「다음에 할 일」 (보드 03). 끝나지 않은 태스크를 마감이 빠른(지난) 순으로, 마감 없는 것은 뒤.
 *
 * @param limit - 보여 줄 개수. 웹 3 · 태블릿 · 모바일 2
 */
export function getNextTasks(tasks: Task[], limit: number) {
  return tasks
    .filter((task) => task.status !== "DONE")
    .sort((a, b) => (a.dueDate || "9").localeCompare(b.dueDate || "9") || a.order - b.order)
    .slice(0, limit);
}

/** `MM.DD` (보드 03 「08.01 시작」) */
export function formatMonthDot(value: string) {
  return value ? value.slice(5).replace("-", ".") : "";
}

/**
 * 목표 · 태스크 상태를 프로젝트 상태에 맞춰 화면용으로 바꾼다 (CHANGES-1201 M-23 · 상세 개요 · 목표 탭 · 목표 상세).
 *
 * 계획 → 목표는 계획 · 태스크는 할 일(진행률 0% · 모자이크 회색 · 빈 상태 상자), 완료 → 모두 완료(100% · 모자이크 초록 · ✓).
 * 진행 중 · 보류는 그대로. 저장된 값은 바꾸지 않는다.
 *
 * @example
 * alignToProjectStatus("DONE", goals, tasks).tasks.every((task) => task.status === "DONE") // true
 */
export function alignToProjectStatus(projectStatus: ProjectStatus, goals: Goal[], tasks: Task[]) {
  if (projectStatus === "PLANNED") {
    return {
      goals: goals.map((goal) => ({ ...goal, status: "NOT_STARTED" as const })),
      tasks: tasks.map((task) => ({ ...task, status: "TODO" as const })),
    };
  }
  if (projectStatus === "DONE") {
    return {
      goals: goals.map((goal) => ({ ...goal, status: "COMPLETED" as const })),
      tasks: tasks.map((task) => ({ ...task, status: "DONE" as const })),
    };
  }
  return { goals, tasks };
}

/**
 * 보류 프로젝트가 마감을 넘긴 일수 (CHANGES-1201 M-23). 빨간 「지연」이 아니라 회색 「N일 지남」 · 마감 줄 회색으로 보여 준다.
 *
 * @param today - `YYYY-MM-DD`
 * @returns 지난 일수. 보류가 아니거나 마감 전이면 null
 */
export function getHoldPastDays(project: Pick<Project, "status" | "endDate">, today: string) {
  if (project.status !== "ON_HOLD" || !project.endDate || project.endDate >= today) {
    return null;
  }

  return getDayDelta(project.endDate, today);
}
