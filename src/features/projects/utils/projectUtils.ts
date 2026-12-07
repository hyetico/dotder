import { computeProjectGoalStats } from "@/features/goals/utils/goalUtils";
import { getProjectTeamLabel } from "@/features/projects/utils/projectTeam";

import { getDayDelta, parseDateKey, toDateKey } from "@/lib/date";

import type { Goal } from "@/features/goals/types/goal";
import type {
  Project,
  ProjectDeadlineChange,
  ProjectListItem,
  ProjectStatus,
} from "@/features/projects/types/project";
import type { Task } from "@/features/tasks/types/task";
import type { ProjectStatusColorKey } from "@/lib/statusColors";

export function getProjectVisualStatus(
  status: ProjectStatus,
  delayed = false,
): ProjectStatusColorKey {
  if (delayed && status === "IN_PROGRESS") {
    return "DELAYED";
  }

  return status;
}

/**
 * 새 목표 · 태스크를 막는 까닭을 툴팁 글로 돌려준다 (CHANGES-1130 B · 상태표 ST-T-01 · docs/03 Notice).
 *
 * 보류 · 완료 · 지연(진행 중인데 마감이 지남)이면 막는다. 계획은 마감이 지나도 막지 않는다 (CHANGES-1201 M-24). 메모 → 목표 · 태스크 바꾸기도 같이 막는다.
 *
 * @param project - 프로젝트. 없으면 막지 않는다
 * @returns 막으면 툴팁 글, 아니면 undefined
 */
export function getProjectAddLockTip(
  project: Pick<Project, "status" | "endDate"> | null | undefined,
  today: Date = new Date(),
): string | undefined {
  if (!project) {
    return undefined;
  }
  if (project.status === "ON_HOLD") {
    return "보류 중인 프로젝트에는 추가할 수 없어요";
  }
  if (project.status === "DONE") {
    return "완료한 프로젝트에는 추가할 수 없어요";
  }
  if (isProjectDelayed(project, today)) {
    return "지연된 프로젝트에는 추가할 수 없어요";
  }
  // 계획 · 진행 중은 마감이 지나도 추가를 막지 않는다 (CHANGES-1201 M-24)
  return undefined;
}

/** 보류 프로젝트의 목표 · 태스크를 고치려 할 때 툴팁 (docs/03 Notice) */
export const HOLD_EDIT_LOCK_TIP = "보류 중인 프로젝트에서는 고칠 수 없어요";

/**
 * 이미 있는 목표 · 태스크를 고칠 수 없는 프로젝트인지 확인한다 (상태표 ST-T-01 「수정 · 완료」).
 *
 * 보류 · 완료 프로젝트는 보기만 한다 — 체크 · 상태 · 이름 · 설명 · 태그 · 우선순위 · 마감 · 삭제 모두. 프로젝트가 없으면 잠그지 않는다.
 */
export function isProjectItemsLocked(project: Pick<Project, "status"> | null | undefined) {
  return project?.status === "ON_HOLD" || project?.status === "DONE";
}

/**
 * 목표 · 태스크 수정을 막는 툴팁 글. 보류만 문구가 있다 (완료는 안내 띠가 읽기만이라고 알린다).
 */
export function getProjectEditLockTip(project: Pick<Project, "status"> | null | undefined) {
  return project?.status === "ON_HOLD" ? HOLD_EDIT_LOCK_TIP : undefined;
}

/**
 * 지금 상태에서 다른 상태로 바꿀 수 있는지 확인한다 (CHANGES-1130 H · 상태표 ST-T-01 「상태 바꾸기」).
 *
 * 진행 중(지연 포함) · 보류 → 계획 ✕ · 메인은 보류 ✕ · 완료 → 어디로도 ✕. 고를 수 없는 상태는 상태 칸에서 흐리게.
 *
 * @param from - 지금 저장된 상태
 * @param to - 바꿀 상태
 * @param isMain - 메인 프로젝트인지
 *
 * @example
 * canChangeProjectStatus("IN_PROGRESS", "PLANNED", false) // false
 */
export function canChangeProjectStatus(from: ProjectStatus, to: ProjectStatus, isMain: boolean) {
  if (from === to) {
    return true;
  }
  if (from === "DONE" || to === "PLANNED") {
    return false;
  }
  return !(to === "ON_HOLD" && isMain);
}

/**
 * 상태 칸에서 고를 수 없는 칸의 까닭 툴팁 (CHANGES-1130 M 3 · 7 · 보드 EX-W-05).
 *
 * @param from - 지금 저장된 상태
 * @param to - 막힌 칸의 상태
 * @param isMain - 메인 프로젝트인지
 * @returns 막힌 까닭. 고를 수 있으면 undefined
 */
export function getProjectStatusLockTip(
  from: ProjectStatus,
  to: ProjectStatus,
  isMain: boolean,
): string | undefined {
  if (canChangeProjectStatus(from, to, isMain)) {
    return undefined;
  }
  if (to === "PLANNED") {
    return from === "ON_HOLD"
      ? "한 번 시작한 프로젝트는 계획으로 되돌릴 수 없어요"
      : "진행 중인 프로젝트는 계획으로 돌릴 수 없어요";
  }
  if (to === "ON_HOLD" && isMain) {
    return "메인 프로젝트는 보류할 수 없어요";
  }
  return undefined;
}

/** 메인으로 고를 수 없을 때 툴팁 (CHANGES-1130 E) */
export const MAIN_ONLY_IN_PROGRESS_TIP = "진행 중인 프로젝트만 메인으로 지정할 수 있어요";

/**
 * 메인 프로젝트가 될 수 있는지 확인한다 (CHANGES-1130 E).
 *
 * 진행 중(지연 포함)이고 보관하지 않은 프로젝트만. 계획 · 보류 · 완료 · 보관은 안 된다.
 */
/**
 * 메인 표시(왕관 · 「메인 프로젝트」 배지 · 「메인 해제」)를 보일지 확인한다 (CHANGES-1201 M-25).
 *
 * 메인은 진행 중(지연 포함)만 — 계획 · 보류 · 완료면 메인 값이 남아 있어도 표시하지 않는다.
 */
export function isShownAsMain(project: Pick<Project, "isMain" | "status">) {
  return project.isMain && project.status === "IN_PROGRESS";
}

export function canBeMainProject(project: Pick<Project, "status" | "archivedAt">) {
  return project.status === "IN_PROGRESS" && !project.archivedAt;
}

export function getProjectStatusLabel(status: ProjectStatusColorKey) {
  switch (status) {
    case "PLANNED":
      return "계획";

    case "IN_PROGRESS":
      return "진행 중";

    case "ON_HOLD":
      return "보류";

    case "DONE":
      return "완료";

    case "DELAYED":
      return "지연";

    default:
      return status;
  }
}

export function isProjectDelayed(
  project: Pick<Project, "endDate" | "status">,
  today: Date = new Date(),
) {
  if (project.status !== "IN_PROGRESS") {
    return false;
  }

  return getProjectScheduleMark(project, today)?.tone === "delayed";
}

function startOfLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function parseProjectDay(value: string) {
  return parseDateKey(value) ?? new Date(Number.NaN);
}

export function getProjectDaysAfterEnd(endDate: string, today: Date = new Date()) {
  const end = parseProjectDay(endDate);
  const current = startOfLocalDay(today);

  return Math.round((current.getTime() - end.getTime()) / 86_400_000);
}

export type ProjectScheduleMark = {
  tone: "delayed" | "done" | "remaining";
  days: number;
  label: string;
  description: string;
};

export function getProjectScheduleMark(
  project: Pick<Project, "endDate" | "status">,
  today: Date = new Date(),
): ProjectScheduleMark | null {
  const daysAfterEnd = getProjectDaysAfterEnd(project.endDate, today);

  if (project.status === "DONE") {
    const days = Math.abs(daysAfterEnd);

    if (daysAfterEnd > 0) {
      return {
        tone: "done",
        days,
        label: `+${days}일`,
        description: `마감 후 ${days}일`,
      };
    }

    if (daysAfterEnd < 0) {
      return {
        tone: "done",
        days,
        label: `+${days}일`,
        description: `여유 ${days}일`,
      };
    }

    return {
      tone: "done",
      days: 0,
      label: "+0일",
      description: "마감 당일 완료",
    };
  }

  if (daysAfterEnd > 0) {
    return {
      tone: "delayed",
      days: daysAfterEnd,
      label: `+${daysAfterEnd}일`,
      description: `${daysAfterEnd}일 지연`,
    };
  }

  if (project.status === "IN_PROGRESS" && daysAfterEnd < 0) {
    const days = Math.abs(daysAfterEnd);

    return {
      tone: "remaining",
      days,
      label: `-${days}일`,
      description: `마감까지 ${days}일`,
    };
  }

  if (project.status === "IN_PROGRESS" && daysAfterEnd === 0) {
    return {
      tone: "remaining",
      days: 0,
      label: "D-Day",
      description: "마감 당일",
    };
  }

  return null;
}

export function resolveProjectProgress(status: ProjectStatus, calculatedProgress: number) {
  switch (status) {
    case "PLANNED":
      return 0;

    case "DONE":
      return 100;

    case "IN_PROGRESS":
    case "ON_HOLD":
    default:
      return calculatedProgress;
  }
}

export function formatSignedProjectDays(days: number) {
  if (days > 0) {
    return `+${days}일`;
  }

  return `${days}일`;
}

export type ProjectDeadlineHistorySummary = {
  changeCount: number;
  totalExtendedDays: number;
  slipFromOriginalDays: number;
  originalEndDate: string;
};

export function summarizeProjectDeadlineChanges(
  changes: ProjectDeadlineChange[],
  currentEndDate: string,
): ProjectDeadlineHistorySummary {
  const ordered = [...changes].sort((left, right) => {
    if (left.changedAt < right.changedAt) {
      return -1;
    }

    if (left.changedAt > right.changedAt) {
      return 1;
    }

    return left.id - right.id;
  });

  const originalEndDate = ordered[0]?.previousEndDate ?? currentEndDate;

  const totalExtendedDays = ordered.reduce((sum, change) => {
    const delta = getDayDelta(change.previousEndDate, change.nextEndDate);

    return delta > 0 ? sum + delta : sum;
  }, 0);

  return {
    changeCount: ordered.length,
    totalExtendedDays,
    slipFromOriginalDays: getDayDelta(originalEndDate, currentEndDate),
    originalEndDate,
  };
}

export function getProjectSpanDays(startDate: string, endDate: string) {
  const start = parseProjectDay(startDate);
  const end = parseProjectDay(endDate);

  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000);

  return Math.max(days + 1, 1);
}

export type ProjectDeadlineTone = "remaining" | "today" | "overdue" | "done";

export type ProjectScheduleSnapshot = {
  totalDays: number;
  elapsedDays: number;
  remainingDays: number;
  overdueDays: number;
  progress: number;
  tone: ProjectDeadlineTone;
  value: string;
  caption: string;
  started: boolean;
};

export function getProjectScheduleSnapshot(
  project: Pick<Project, "startDate" | "endDate" | "status">,
  today: Date = new Date(),
): ProjectScheduleSnapshot {
  const totalDays = getProjectSpanDays(project.startDate, project.endDate);

  const daysAfterStart = getProjectDaysAfterEnd(project.startDate, today);

  const daysAfterEnd = getProjectDaysAfterEnd(project.endDate, today);

  const elapsedDays = daysAfterStart < 0 ? 0 : Math.min(totalDays, daysAfterStart + 1);

  const remainingDays = daysAfterEnd < 0 ? Math.abs(daysAfterEnd) : 0;

  const overdueDays = daysAfterEnd > 0 ? daysAfterEnd : 0;

  const start = parseProjectDay(project.startDate);
  const end = parseProjectDay(project.endDate);
  const current = startOfLocalDay(today);
  const span = end.getTime() - start.getTime();

  const progress =
    span <= 0
      ? current.getTime() >= end.getTime()
        ? 100
        : 0
      : Math.min(
          100,
          Math.max(0, Math.round(((current.getTime() - start.getTime()) / span) * 100)),
        );

  if (project.status === "DONE") {
    return {
      totalDays,
      elapsedDays,
      remainingDays,
      overdueDays,
      progress,
      tone: "done",
      value: "완료",
      caption:
        overdueDays > 0
          ? `마감 후 ${overdueDays}일`
          : remainingDays > 0
            ? `여유 ${remainingDays}일`
            : "마감 당일 완료",
      started: daysAfterStart >= 0,
    };
  }

  if (overdueDays > 0) {
    return {
      totalDays,
      elapsedDays,
      remainingDays,
      overdueDays,
      progress,
      tone: "overdue",
      value: `${overdueDays}일`,
      caption: "마감일을 지났습니다",
      started: true,
    };
  }

  if (daysAfterEnd === 0) {
    return {
      totalDays,
      elapsedDays,
      remainingDays,
      overdueDays,
      progress,
      tone: "today",
      value: "D-Day",
      caption: "오늘이 마감일입니다",
      started: true,
    };
  }

  return {
    totalDays,
    elapsedDays,
    remainingDays,
    overdueDays,
    progress,
    tone: "remaining",
    value: `${remainingDays}일`,
    caption: "마감까지 남음",
    started: daysAfterStart >= 0,
  };
}

export function computeProjectTaskStats(projectId: number, tasks: Task[]) {
  const projectTasks = tasks.filter((task) => task.projectId === projectId);

  const totalTasks = projectTasks.length;

  const completedTasks = projectTasks.filter((task) => task.status === "DONE").length;

  const calculatedProgress = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  return {
    completedTasks,
    totalTasks,
    calculatedProgress,
  };
}

export type ProjectStats = {
  total: number;
  planned: number;
  inProgress: number;
  onHold: number;
  done: number;
  delayed: number;
};

export function computeProjectStats(
  projects: (Pick<Project, "status"> & {
    isDelayed?: boolean;
  })[],
): ProjectStats {
  const total = projects.length;

  if (total === 0) {
    return {
      total: 0,
      planned: 0,
      inProgress: 0,
      onHold: 0,
      done: 0,
      delayed: 0,
    };
  }

  const planned = projects.filter((project) => project.status === "PLANNED").length;

  const inProgress = projects.filter((project) => project.status === "IN_PROGRESS").length;

  const onHold = projects.filter((project) => project.status === "ON_HOLD").length;

  const done = projects.filter((project) => project.status === "DONE").length;

  const delayed = projects.filter(
    (project) => project.status === "IN_PROGRESS" && project.isDelayed,
  ).length;

  return {
    total,
    planned,
    inProgress,
    onHold,
    done,
    delayed,
  };
}

/**
 * 상태를 직접 고르지 않은 프로젝트의 상태를 시작일로 정한다 (PRD 7-2).
 *
 * @param startDate - 시작일 `YYYY-MM-DD`. 비어 있으면 계획
 * @param today - 기준 날짜 `YYYY-MM-DD`
 * @returns 시작일이 오늘이거나 지났으면 진행 중, 아니면 계획
 *
 * @example
 * getAutoProjectStatus("2026-11-01", "2026-11-24") // "IN_PROGRESS"
 */
export function getAutoProjectStatus(startDate: string, today: string): ProjectStatus {
  return startDate && startDate <= today ? "IN_PROGRESS" : "PLANNED";
}

/**
 * 화면에 보일 상태. 직접 고른 상태는 그대로, 아니면 시작일로 계산한다 (P-2).
 *
 * @param today - 기준 날짜 `YYYY-MM-DD`. 테스트할 때만 넘긴다
 */
export function resolveProjectStatus(
  project: Pick<Project, "status" | "isStatusManual" | "startDate">,
  today = toDateKey(new Date()),
): ProjectStatus {
  return project.isStatusManual ? project.status : getAutoProjectStatus(project.startDate, today);
}

export function enrichProject(
  project: Project,
  tasks: Task[],
  goals: Goal[] = [],
): ProjectListItem {
  const stats = computeProjectTaskStats(project.id, tasks);

  const goalStats = computeProjectGoalStats(project.id, goals);

  const progress = resolveProjectProgress(project.status, stats.calculatedProgress);

  return {
    ...project,
    completedTasks: stats.completedTasks,
    totalTasks: stats.totalTasks,
    completedGoals: goalStats.completedGoals,
    totalGoals: goalStats.totalGoals,
    progress,
    isDelayed: isProjectDelayed(project),
    teamName: getProjectTeamLabel(project),
  };
}
