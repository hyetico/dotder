import { getAutoGoalStatus } from "@/features/goals/utils/goalUtils";
import { getProjectAddLockTip } from "@/features/projects/utils/projectUtils";

import { toDateKey } from "@/lib/date";
import { mockGoals } from "@/lib/mock/goals";
import { recordProjectHistory } from "@/lib/mock/projectHistory";
import { mockProjects } from "@/lib/mock/projects";
import { mockTasks } from "@/lib/mock/tasks";
import { forgetActivity, recordActivity } from "@/lib/storage/activity";
import { ensureDataLoaded, replaceItems, saveData } from "@/lib/storage/dotderData";

import type { Task } from "@/features/tasks/types/task";
import type { ProjectScope } from "@/lib/projectRoutes";

/**
 * 태스크가 바뀐 목표의 상태를 태스크에 맞춘다 (CHANGES-1130 I). 직접 고른 목표(`isStatusManual`가 false가 아님)는 그대로 둔다.
 *
 * 상태는 계산값이라 기록 · 활동으로 남기지 않는다.
 *
 * @param goalIds - 태스크가 붙었거나 떨어진 목표 id (없으면 건너뜀)
 */
function syncAutoGoalStatus(...goalIds: (number | undefined)[]) {
  for (const goalId of new Set(goalIds)) {
    const index = mockGoals.findIndex((goal) => goal.id === goalId);
    const goal = mockGoals[index];

    if (!goal || goal.isStatusManual !== false) {
      continue;
    }

    const status = getAutoGoalStatus(mockTasks.filter((task) => task.goalId === goal.id));

    if (status !== goal.status) {
      mockGoals[index] = { ...goal, status };
    }
  }
}

/**
 * 완료한 목표에 태스크가 들어오면 그 목표를 진행 중으로 되돌린다 — 직접 완료로 고른 목표도 (CHANGES-1130 L · 보드 DL-W-07).
 *
 * @param goalId - 태스크가 새로 들어간 목표 id (없으면 건너뜀)
 */
function reopenCompletedGoal(goalId: number | undefined) {
  const index = mockGoals.findIndex((goal) => goal.id === goalId);
  const goal = mockGoals[index];

  if (goal?.status === "COMPLETED") {
    mockGoals[index] = { ...goal, status: "IN_PROGRESS" };
  }
}

export async function getTasks(scope: ProjectScope): Promise<Task[]> {
  await ensureDataLoaded();
  const result =
    scope === "all" ? [...mockTasks] : mockTasks.filter((task) => task.projectId === scope);

  return result;
}

/** 진행 중이 되면 시작일을 적는다 — 이미 있으면 그대로 (CHANGES-1201 D) */
const withStartedAt = (task: Task, previousStatus?: Task["status"]): Task =>
  task.status === "IN_PROGRESS" && previousStatus !== "IN_PROGRESS" && !task.startedAt
    ? { ...task, startedAt: toDateKey(new Date()) }
    : task;

export async function createTask(input: Task): Promise<Task> {
  await ensureDataLoaded();
  const newTask = withStartedAt(input);
  const project = mockProjects.find((item) => item.id === newTask.projectId);

  // 지연 · 보류 프로젝트에는 새 태스크를 막는다 (CHANGES-1130 B)
  const lockTip = getProjectAddLockTip(project);
  if (lockTip) {
    throw new Error(lockTip);
  }

  replaceItems(mockTasks, [...mockTasks, newTask]);
  reopenCompletedGoal(newTask.goalId);
  syncAutoGoalStatus(newTask.goalId);
  // 프로젝트 없는 태스크는 projectId 0
  recordActivity({
    projectId: newTask.projectId || null,
    target: "task",
    id: newTask.id,
    action: "create",
  });
  if (newTask.projectId) {
    recordProjectHistory({
      projectId: newTask.projectId,
      kind: "add",
      target: "task",
      name: newTask.title,
    });
  }

  await saveData();

  return newTask;
}

export async function updateTask(input: Task): Promise<Task> {
  await ensureDataLoaded();
  const previous = mockTasks.find((task) => task.id === input.id);
  const updatedTask = withStartedAt(input, previous?.status);
  replaceItems(
    mockTasks,
    mockTasks.map((task) => (task.id === updatedTask.id ? updatedTask : task)),
  );
  // 다른 목표로 옮겨 넣은 것도 「태스크가 추가됨」으로 본다
  if (previous?.goalId !== updatedTask.goalId) {
    reopenCompletedGoal(updatedTask.goalId);
  }
  syncAutoGoalStatus(previous?.goalId, updatedTask.goalId);
  recordActivity({
    projectId: updatedTask.projectId || null,
    target: "task",
    id: updatedTask.id,
    action: updatedTask.status === "DONE" && previous?.status !== "DONE" ? "done" : "edit",
  });

  // 상태가 바뀌면 기록 (완료는 따로 · 보드 08)
  if (previous && previous.status !== updatedTask.status && updatedTask.projectId) {
    recordProjectHistory({
      projectId: updatedTask.projectId,
      kind: updatedTask.status === "DONE" ? "done" : "status",
      target: "task",
      name: updatedTask.title,
      from: previous.status,
      to: updatedTask.status,
    });
  }

  await saveData();

  return updatedTask;
}

export async function deleteTask(taskId: number): Promise<number> {
  await ensureDataLoaded();
  const removed = mockTasks.find((task) => task.id === taskId);
  replaceItems(
    mockTasks,
    mockTasks.filter((task) => task.id !== taskId),
  );
  syncAutoGoalStatus(removed?.goalId);
  recordActivity({
    projectId: removed?.projectId || null,
    target: "task",
    id: taskId,
    action: "delete",
  });
  if (removed?.projectId) {
    recordProjectHistory({
      projectId: removed.projectId,
      kind: "delete",
      target: "task",
      name: removed.title,
    });
  }

  await saveData();

  return taskId;
}

/**
 * 지운 태스크를 같은 id로 다시 넣는다 (삭제 토스트 「되돌리기」).
 *
 * 되돌리기는 활동으로 세지 않는다: 만들기 표시를 남기지 않고, 삭제 때 남긴 표시를 지운다.
 */
export async function restoreTask(task: Task): Promise<Task> {
  await ensureDataLoaded();
  if (!mockTasks.some((item) => item.id === task.id)) {
    replaceItems(mockTasks, [...mockTasks, task]);
  }
  syncAutoGoalStatus(task.goalId);
  forgetActivity({
    projectId: task.projectId || null,
    target: "task",
    id: task.id,
    action: "delete",
  });

  await saveData();

  return task;
}

/**
 * 목표를 지울 때 그 목표에 묶인 태스크의 연결만 푼다 (태스크는 남는다).
 *
 * @param goalId - 지운 목표 id
 */
export function unlinkTasksFromGoal(goalId: number) {
  replaceItems(
    mockTasks,
    mockTasks.map((task) => (task.goalId === goalId ? { ...task, goalId: undefined } : task)),
  );
}

/**
 * 프로젝트를 지울 때 그 프로젝트의 태스크를 함께 지운다 (REBUILD 6 버그 2).
 *
 * @returns 지운 태스크 (되돌리기에 쓴다)
 */
export function removeTasksOfProject(projectId: number): Task[] {
  const removed = mockTasks.filter((task) => task.projectId === projectId);
  replaceItems(
    mockTasks,
    mockTasks.filter((task) => task.projectId !== projectId),
  );
  return removed;
}

/** 프로젝트 삭제 되돌리기 때 태스크를 다시 넣는다 */
export function restoreTasks(tasks: Task[]) {
  const ids = new Set(mockTasks.map((task) => task.id));
  replaceItems(mockTasks, [...mockTasks, ...tasks.filter((task) => !ids.has(task.id))]);
}
