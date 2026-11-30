export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE";

export type TaskPriority = "LOW" | "MEDIUM" | "HIGH";

export type Task = {
  id: number;

  projectId: number;

  goalId?: number;

  title: string;

  description: string;

  status: TaskStatus;

  priority: TaskPriority;

  dueDate: string;

  /** 시작일 `YYYY-MM-DD` — 진행 중으로 바꾼 날(자동 · 고칠 수 있음, CHANGES-1201 D). 없으면 시작 전 */
  startedAt?: string;

  /**
   * 마감일 연동 (CHANGES-1130 L). true면 마감일 = 목표 마감(목표가 있을 때) 또는 프로젝트 마감이고, 그 마감이 바뀌면 같이 바뀐다.
   * 값이 없는 예전 태스크는 연동하지 않은 것으로 본다
   */
  isDueLinked?: boolean;

  createdBy: number;

  order: number;

  /** 이 태스크를 추가한 메모 id (CHANGES-1201 A). 메모에서 추가하지 않았으면 없음 */
  fromMemoId?: number;
};
