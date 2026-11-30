import { getGoals, removeGoalsOfProject, restoreGoals } from "@/features/goals/api/goals";
import { getMemos, removeMemosOfProject, restoreMemos } from "@/features/memos/api/memos";
import { syncLinkedDueDates } from "@/features/projects/api/dueLink";
import { decodeActivityCounts, type ActivityDay } from "@/features/projects/utils/activityMosaic";
import { getProjectInitial } from "@/features/projects/utils/projectDisplay";
import {
  canBeMainProject,
  enrichProject,
  getProjectDaysAfterEnd,
  MAIN_ONLY_IN_PROGRESS_TIP,
  resolveProjectStatus,
} from "@/features/projects/utils/projectUtils";
import { getTasks, removeTasksOfProject, restoreTasks } from "@/features/tasks/api/tasks";

import { toDateKey } from "@/lib/date";
import { MOCK_ACTIVITY_FROM, mockProjectActivity } from "@/lib/mock/projectActivity";
import {
  getProjectDeadlineChanges,
  recordProjectDeadlineChange,
  removeProjectDeadlineChanges,
} from "@/lib/mock/projectDeadlineChanges";
import {
  mockProjectHistory,
  recordProjectHistory,
  removeProjectHistory,
  type ProjectHistoryEntry,
} from "@/lib/mock/projectHistory";
import { mockProjects } from "@/lib/mock/projects";
import { removeMainFromFavorites } from "@/lib/projectSwitcherPreferences";
import {
  activityMarks,
  countActivity,
  recordActivity,
  removeProjectActivity,
  restoreActivity,
  type ActivityMark,
} from "@/lib/storage/activity";
import { ensureDataLoaded, saveData } from "@/lib/storage/dotderData";
import { readMode, setMode } from "@/lib/storage/dotderMode";

import type { Goal } from "@/features/goals/types/goal";
import type { Memo } from "@/features/memos/types/memo";
import type {
  Project,
  ProjectDeadlineChange,
  ProjectListItem,
} from "@/features/projects/types/project";
import type { Task } from "@/features/tasks/types/task";

export type CreateProjectInput = Omit<Project, "id" | "icon"> & {
  icon?: string;
};

// 보관한 프로젝트는 목록 · 전환 · 고르기에서 뺀다 (보관함은 getArchivedProjects)
const isActiveProject = (project: Project) => !project.archivedAt;

export async function getProjects(): Promise<Project[]> {
  await ensureDataLoaded();
  return mockProjects.filter(isActiveProject).map((project) => ({
    ...project,
    status: resolveProjectStatus(project),
    tags: [...project.tags],
  }));
}

export async function getProjectListItems(): Promise<ProjectListItem[]> {
  await ensureDataLoaded();
  const [tasks, goals] = await Promise.all([getTasks("all"), getGoals("all")]);

  return mockProjects
    .filter(isActiveProject)
    .map((project) =>
      enrichProject({ ...project, status: resolveProjectStatus(project) }, tasks, goals),
    );
}

/**
 * 보관함(01-h)에 보일 프로젝트. 최근에 보관한 것이 앞.
 */
export async function getArchivedProjectListItems(): Promise<ProjectListItem[]> {
  await ensureDataLoaded();
  const [tasks, goals] = await Promise.all([getTasks("all"), getGoals("all")]);

  return mockProjects
    .filter((project) => project.archivedAt)
    .sort((a, b) => (b.archivedAt ?? "").localeCompare(a.archivedAt ?? ""))
    .map((project) =>
      enrichProject({ ...project, status: resolveProjectStatus(project) }, tasks, goals),
    );
}

/**
 * 프로젝트를 보관하거나(`archivedAt` = 오늘) 보관함에서 꺼낸다(`null`). 메모 보관과 같은 방식.
 *
 * @param archivedAt - 보관한 날 `YYYY-MM-DD`. 복원은 `null`
 * @throws 프로젝트가 없으면
 */
export async function setProjectArchived(
  projectId: number,
  archivedAt: string | null,
): Promise<Project> {
  await ensureDataLoaded();
  const project = mockProjects.find((item) => item.id === projectId);

  if (!project) {
    throw new Error("프로젝트를 찾을 수 없습니다.");
  }

  project.archivedAt = archivedAt;
  project.updatedAt = new Date().toISOString();

  // 메인 프로젝트를 보관하면 메인을 푼다 (보관한 것은 메인이 될 수 없다)
  if (archivedAt) {
    project.isMain = false;
  }

  await saveData();

  return project;
}

/**
 * 프로젝트를 복제한다 (프로토타입 pmenu 「복제」). 이름 뒤에 「 (사본)」, 메인 · 보관은 따라가지 않는다.
 * 목표 · 태스크는 복제하지 않는다.
 */
export async function duplicateProject(projectId: number): Promise<Project> {
  await ensureDataLoaded();
  const source = mockProjects.find((item) => item.id === projectId);

  if (!source) {
    throw new Error("프로젝트를 찾을 수 없습니다.");
  }

  const index = mockProjects.indexOf(source);
  const nextId = mockProjects.reduce((maxId, project) => Math.max(maxId, project.id), 0) + 1;
  const copy: Project = {
    ...source,
    id: nextId,
    name: `${source.name.slice(0, 20)} (사본)`,
    isMain: false,
    archivedAt: null,
    tags: [...source.tags],
  };

  mockProjects.splice(index + 1, 0, copy);

  await saveData();

  return copy;
}

/**
 * 프로젝트별 날짜별 활동 기록을 읽는다 (활동 모자이크).
 *
 * 예시 모드는 예시 활동(목업 고정값), 내 기록은 저장 동작마다 남긴 활동 표시를 센다.
 * 예시 활동은 내 기록 프로젝트에 붙지 않는다 (번호가 같아도).
 *
 * @returns 프로젝트 id → 기록이 있는 날 목록. 기록이 없는 프로젝트는 빠진다
 */
export async function getProjectActivity(): Promise<Record<number, ActivityDay[]>> {
  await ensureDataLoaded();

  if (readMode() === "mine") {
    return countActivity(activityMarks);
  }

  return Object.fromEntries(
    mockProjectActivity.map((item) => [
      item.projectId,
      decodeActivityCounts(MOCK_ACTIVITY_FROM, item.counts),
    ]),
  );
}

/**
 * 프로젝트 마감일 변경 기록을 읽는다 (보드 03 일정 ◇ · 최근 기록).
 *
 * @returns 최근에 바꾼 것이 앞
 */
export async function getProjectDeadlineChangeList(
  projectId: number,
): Promise<ProjectDeadlineChange[]> {
  await ensureDataLoaded();
  return getProjectDeadlineChanges(projectId).map((change) => ({ ...change }));
}

export function readProject(projectId: number): Project | undefined {
  return mockProjects.find((project) => project.id === projectId);
}

export function readProjectName(projectId: number): string | undefined {
  return readProject(projectId)?.name;
}

export function readMainProjectId(): number | null {
  return mockProjects.find((project) => project.isMain)?.id ?? null;
}

export async function getProject(projectId: number): Promise<Project | undefined> {
  await ensureDataLoaded();
  return mockProjects.find((project) => project.id === projectId);
}

export async function getProjectListItem(projectId: number): Promise<ProjectListItem | null> {
  await ensureDataLoaded();
  const project = await getProject(projectId);

  // 쿼리 데이터는 undefined가 될 수 없어서 없는 프로젝트는 null (콘솔 오류 방지)
  if (!project) {
    return null;
  }

  const [tasks, goals] = await Promise.all([getTasks("all"), getGoals("all")]);

  return enrichProject(project, tasks, goals);
}

export async function createProject(input: CreateProjectInput): Promise<Project> {
  await ensureDataLoaded();
  const nextId = mockProjects.reduce((maxId, project) => Math.max(maxId, project.id), 0) + 1;

  const newProject: Project = {
    ...input,
    id: nextId,
    updatedAt: new Date().toISOString(),
    icon: input.icon ?? getProjectInitial(input.name),
  };

  if (newProject.isMain) {
    mockProjects.forEach((project) => {
      project.isMain = false;
    });
  }

  mockProjects.push(newProject);
  recordProjectHistory({ projectId: newProject.id, kind: "create", target: "project" });
  recordActivity({
    projectId: newProject.id,
    target: "project",
    id: newProject.id,
    action: "create",
  });

  await saveData();

  return newProject;
}

export async function updateProject(
  updatedProject: Project,
  deadlineChangeReason?: string,
): Promise<Project> {
  await ensureDataLoaded();
  const projectIndex = mockProjects.findIndex((project) => project.id === updatedProject.id);

  if (projectIndex === -1) {
    throw new Error("프로젝트를 찾을 수 없습니다.");
  }

  const currentProject = mockProjects[projectIndex];

  const blocksDeadlineChange = (status: Project["status"]) =>
    status === "ON_HOLD" || status === "DONE";

  if (
    currentProject.endDate !== updatedProject.endDate &&
    blocksDeadlineChange(currentProject.status) &&
    blocksDeadlineChange(updatedProject.status)
  ) {
    throw new Error(
      currentProject.status === "ON_HOLD"
        ? "보류 중인 프로젝트는 마감일을 변경할 수 없습니다. 진행 중으로 변경한 뒤 바꿔주세요."
        : "완료된 프로젝트는 마감일을 변경할 수 없습니다.",
    );
  }

  if (updatedProject.isMain) {
    mockProjects.forEach((project) => {
      project.isMain = project.id === updatedProject.id;
    });
  }

  if (currentProject.endDate !== updatedProject.endDate) {
    const overdueDays = getProjectDaysAfterEnd(currentProject.endDate);

    recordProjectDeadlineChange({
      projectId: updatedProject.id,
      previousEndDate: currentProject.endDate,
      nextEndDate: updatedProject.endDate,
      changedAt: new Date().toISOString(),
      overdueDaysAtChange: Math.max(overdueDays, 0),
      reason: deadlineChangeReason,
    });
  }

  // 상태 · 마감 변경 기록 (보드 08)
  if (currentProject.status !== updatedProject.status) {
    recordProjectHistory({
      projectId: updatedProject.id,
      kind: "status",
      target: "project",
      from: currentProject.status,
      to: updatedProject.status,
    });
  }

  mockProjects[projectIndex] = { ...updatedProject, updatedAt: new Date().toISOString() };
  // 마감일을 연동한 목표 · 태스크도 같이 바뀐다 (CHANGES-1130 L)
  if (currentProject.endDate !== updatedProject.endDate) {
    syncLinkedDueDates();
  }
  // 상태 · 마감 변경도 edit. 완료로 바꾼 저장만 done
  recordActivity({
    projectId: updatedProject.id,
    target: "project",
    id: updatedProject.id,
    action: updatedProject.status === "DONE" && currentProject.status !== "DONE" ? "done" : "edit",
  });

  await saveData();

  return updatedProject;
}

const deletedSnapshots = new Map<
  number,
  { goals: Goal[]; tasks: Task[]; memos: Memo[]; activity: ActivityMark[] }
>();

/** 프로젝트에 딸린 목표 · 태스크 · 메모 수 (삭제 확인창 · 보드 03-f) */
export async function getProjectChildCounts(projectId: number) {
  await ensureDataLoaded();
  const [goals, tasks, memos] = await Promise.all([
    getGoals(projectId),
    getTasks(projectId),
    getMemos(),
  ]);
  return {
    goals: goals.length,
    tasks: tasks.length,
    memos: memos.filter((memo) => memo.projectId === projectId).length,
  };
}

/**
 * 프로젝트 기록 (보드 08). 추가 · 삭제 · 상태 · 완료 기록 + 마감 변경 기록을 최근 순으로.
 */
export async function getProjectHistory(projectId: number): Promise<ProjectHistoryEntry[]> {
  await ensureDataLoaded();
  const recorded = mockProjectHistory.filter((entry) => entry.projectId === projectId);
  const legacy: ProjectHistoryEntry[] = getProjectDeadlineChanges(projectId).map((change) => ({
    id: -change.id,
    projectId,
    at: change.changedAt,
    kind: "deadline",
    target: "project",
    from: change.previousEndDate,
    to: change.nextEndDate,
    reason: change.reason,
  }));
  return [...recorded, ...legacy].sort((a, b) => b.at.localeCompare(a.at));
}

export async function deleteProject(projectId: number): Promise<number> {
  await ensureDataLoaded();
  const projectIndex = mockProjects.findIndex((project) => project.id === projectId);

  if (projectIndex === -1) {
    throw new Error("프로젝트를 찾을 수 없습니다.");
  }

  // 목표 · 태스크 · 메모도 함께 지우고, 되돌리기를 위해 남겨 둔다 (REBUILD 6 버그 2)
  deletedSnapshots.set(projectId, {
    goals: removeGoalsOfProject(projectId),
    tasks: removeTasksOfProject(projectId),
    memos: removeMemosOfProject(projectId),
    activity: removeProjectActivity(projectId),
  });
  mockProjects.splice(projectIndex, 1);
  removeProjectDeadlineChanges(projectId);
  removeProjectHistory(projectId);

  await saveData();

  return projectId;
}

export async function setMainProject(projectId: number): Promise<Project> {
  await ensureDataLoaded();
  const targetProject = mockProjects.find((project) => project.id === projectId);

  if (!targetProject) {
    throw new Error("프로젝트를 찾을 수 없습니다.");
  }

  // 진행 중인 프로젝트만 메인 (CHANGES-1130 E)
  if (!canBeMainProject({ ...targetProject, status: resolveProjectStatus(targetProject) })) {
    throw new Error(MAIN_ONLY_IN_PROGRESS_TIP);
  }

  mockProjects.forEach((project) => {
    project.isMain = project.id === projectId;
  });
  // 메인으로 정하면 즐겨찾기에서 저절로 빠진다 (CHANGES-1130 K · 보드 MM-W-03)
  removeMainFromFavorites(projectId);

  await saveData();

  return targetProject;
}

/**
 * 상태만 바꾼다 (상세 안내 띠 [진행 재개] · 완료 확인창). 상태 기록 · 활동을 남긴다.
 *
 * 완료로 바꾸면 완료 시각을 적고, 메인이었으면 메인에서 해제한다 (CHANGES-1130 D · E).
 *
 * @param projectId - 바꿀 프로젝트
 * @param status - 새 상태
 */
export async function setProjectStatus(projectId: number, status: Project["status"]) {
  await ensureDataLoaded();
  const index = mockProjects.findIndex((project) => project.id === projectId);

  if (index === -1) {
    throw new Error("프로젝트를 찾을 수 없습니다.");
  }

  const current = mockProjects[index];

  if (current.status === status) {
    return current;
  }

  recordProjectHistory({
    projectId,
    kind: "status",
    target: "project",
    from: current.status,
    to: status,
  });
  const isDone = status === "DONE";
  mockProjects[index] = {
    ...current,
    status,
    isStatusManual: true,
    completedAt: isDone ? (current.completedAt ?? toDateKey(new Date())) : current.completedAt,
    isMain: isDone ? false : current.isMain,
    updatedAt: new Date().toISOString(),
  };
  recordActivity({
    projectId,
    target: "project",
    id: projectId,
    action: isDone ? "done" : "edit",
  });
  await saveData();

  return mockProjects[index];
}

export async function clearMainProject(): Promise<void> {
  await ensureDataLoaded();
  mockProjects.forEach((project) => {
    project.isMain = false;
  });
  await saveData();
}

/**
 * 지운 프로젝트를 같은 id로 다시 넣는다 (삭제 토스트 「되돌리기」). 마감 변경 기록은 돌아오지 않는다.
 */
export async function restoreDeletedProject(project: Project): Promise<Project> {
  await ensureDataLoaded();
  if (!mockProjects.some((item) => item.id === project.id)) {
    mockProjects.push({ ...project, tags: [...project.tags] });
    const snapshot = deletedSnapshots.get(project.id);
    if (snapshot) {
      restoreGoals(snapshot.goals);
      restoreTasks(snapshot.tasks);
      restoreMemos(snapshot.memos);
      restoreActivity(snapshot.activity);
      deletedSnapshots.delete(project.id);
    }
  }

  await saveData();

  return project;
}

/**
 * 둘러보기를 마치고 내 기록으로 간다 (E01 4 / 4 [시작하기] · [내 기록으로 돌아가기]). 내 기록 모드로 바꾸기만 한다.
 * 예시는 내 기록에 들어오지 않는다 (예시는 커버 [예시로 둘러보기]로 언제든 다시 볼 수 있다).
 */
export async function startMyRecords() {
  setMode("mine");
}

/**
 * 프로젝트 기간을 줄이며 같이 옮긴 목표 · 태스크 날짜를 기록에 남긴다 (DOC1 날짜 범위).
 */
export async function recordShiftedItems(
  projectId: number,
  moves: {
    target: "goal" | "task";
    /** 옮긴 목표 · 태스크 id (활동 표시) */
    id: number;
    field: "start" | "end";
    name: string;
    from: string;
    to: string;
  }[],
) {
  await ensureDataLoaded();
  moves.forEach((move) =>
    recordProjectHistory({
      projectId,
      kind: move.field === "start" ? "start" : "deadline",
      target: move.target,
      name: move.name,
      from: move.from,
      to: move.to,
    }),
  );
  moves.forEach((move) =>
    recordActivity({ projectId, target: move.target, id: move.id, action: "edit" }),
  );
  await saveData();
}
