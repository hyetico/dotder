import { computeProjectStats } from "@/features/projects/utils/projectUtils";

import type { ProjectListItem, ProjectStatus } from "@/features/projects/types/project";

/**
 * 상태 칸 (보드 01 · ST-W-00): 전체 · 계획 · 진행 중 · 지연 · 보류 · 완료.
 * 「지연」은 저장하지 않는 자동 상태(진행 중인데 마감이 지남)라서, 「진행 중」 칸은 지연을 뺀 수다.
 */
export type ProjectStatusFilter = "all" | ProjectStatus | "DELAYED";

/** 정렬 (보드 01-j · CHANGES-1201 M-2 띄어쓰기): 최근 수정 순 · 마감일 빠른 순 · 이름 순 */
export type ProjectSort = "updated" | "due" | "name";

export const PROJECT_SORT_LABEL: Record<ProjectSort, string> = {
  updated: "최근 수정 순",
  due: "마감일 빠른 순",
  name: "이름 순",
};

export const PROJECT_STATUS_OPTIONS: { value: ProjectStatusFilter; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "PLANNED", label: "계획" },
  { value: "IN_PROGRESS", label: "진행 중" },
  { value: "DELAYED", label: "지연" },
  { value: "ON_HOLD", label: "보류" },
  { value: "DONE", label: "완료" },
];

export type ProjectListQuery = {
  status: ProjectStatusFilter;
  /** 「마감 지남만」 */
  lateOnly: boolean;
  /** 검색어 (이름 · 설명) */
  keyword: string;
  sort: ProjectSort;
  /** 태그. 비면 모두 */
  tags: string[];
  /** 프로젝트 색 (필터 「색」 · CHANGES-1201 M-2). 비면 모두 */
  colors: string[];
  /** 완료 항목 숨기기 (보기) */
  hideDone: boolean;
};

/** 진행 중인데 마감이 지난 프로젝트 (보드 「마감 지남」 · 「마감 지남만」 숫자) */
export function isLateProject(project: ProjectListItem) {
  return project.status === "IN_PROGRESS" && project.isDelayed;
}

/** 상태 칸 숫자와 「N개 중 N개 진행 중 · N개 마감 지남」 */
export function getProjectCounts(projects: ProjectListItem[]) {
  const stats = computeProjectStats(projects);

  return {
    all: stats.total,
    PLANNED: stats.planned,
    IN_PROGRESS: stats.inProgress - stats.delayed,
    DELAYED: stats.delayed,
    ON_HOLD: stats.onHold,
    DONE: stats.done,
    late: stats.delayed,
  } satisfies Record<ProjectStatusFilter | "late", number>;
}

const byName = new Intl.Collator("ko");

function matchesStatus(project: ProjectListItem, status: ProjectStatusFilter) {
  if (status === "all") {
    return true;
  }
  if (status === "DELAYED") {
    return isLateProject(project);
  }
  if (status === "IN_PROGRESS") {
    return project.status === "IN_PROGRESS" && !isLateProject(project);
  }
  return project.status === status;
}

/**
 * 상태 · 마감 지남만 · 검색어 · 태그 · 색 · 완료 숨기기로 거르고 정렬한다.
 *
 * 메인은 늘 맨 앞. 최근 수정순은 `updatedAt`(없으면 id가 큰 것)이 앞, 마감 빠른순은 마감이 없으면 맨 뒤.
 */
export function selectProjects(projects: ProjectListItem[], query: ProjectListQuery) {
  const keyword = query.keyword.trim().toLowerCase();

  const filtered = projects.filter(
    (project) =>
      matchesStatus(project, query.status) &&
      (!query.lateOnly || isLateProject(project)) &&
      (!keyword ||
        project.name.toLowerCase().includes(keyword) ||
        project.description.toLowerCase().includes(keyword)) &&
      (query.tags.length === 0 || query.tags.some((tag) => project.tags.includes(tag))) &&
      (query.colors.length === 0 || query.colors.includes(project.color)) &&
      (!query.hideDone || project.status !== "DONE"),
  );

  return [...filtered].sort((a, b) => {
    // 메인 프로젝트는 어느 정렬에서도 맨 앞 (보드 01)
    if (a.isMain !== b.isMain) {
      return a.isMain ? -1 : 1;
    }

    if (query.sort === "name") {
      return byName.compare(a.name, b.name);
    }

    if (query.sort === "due") {
      if (!a.endDate || !b.endDate) {
        return a.endDate ? -1 : b.endDate ? 1 : 0;
      }

      return a.endDate.localeCompare(b.endDate);
    }

    const updated = (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "");
    return updated !== 0 ? updated : b.id - a.id;
  });
}
