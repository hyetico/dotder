import type { ProjectColorKey } from "@/lib/projectPalette";

export type GoalStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";

export const GOAL_STATUSES: GoalStatus[] = ["NOT_STARTED", "IN_PROGRESS", "COMPLETED"];

export type GoalIcon = "shield" | "layout" | "smartphone" | "users" | "gauge";

export type Goal = {
  id: number;
  projectId: number | null;
  title: string;
  description: string;
  status: GoalStatus;
  /**
   * 상태를 직접 골랐는지. false면 태스크에 따라 저절로 바뀐다 (CHANGES-1130 I).
   * 값이 없는 예전 목표는 직접 고른 것으로 보고 그대로 둔다
   */
  isStatusManual?: boolean;
  /** 색 키 (lib/projectPalette.ts). `null`은 「색 없음」 */
  color: ProjectColorKey | null;
  icon: GoalIcon;
  tags: string[];
  startDate: string;
  endDate: string;
  /** 프로젝트 마감일 연동 (CHANGES-1130 L). true면 마감일 = 프로젝트 마감이고 같이 바뀐다. 값이 없으면 연동 안 함 */
  isDueLinked?: boolean;
  completedTasks: number;
  totalTasks: number;
  progress: number;
  /** 예전 팀 협업 때 담당자. 새로 채우지 않고, 이미 저장된 값은 그대로 둔다 */
  assigneeIds?: number[];
  updatedAt: string;
  /** 이 목표를 추가한 메모 id (CHANGES-1201 A) */
  fromMemoId?: number;
};
