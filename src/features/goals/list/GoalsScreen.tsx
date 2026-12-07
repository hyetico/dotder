"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState, type ReactNode } from "react";

import { useQuery } from "@tanstack/react-query";

import { HeaderActions } from "@/components/shell/HeaderActions";
import { usePageMeta } from "@/components/shell/PageMeta";
import { useFavoriteProjectIds } from "@/components/shell/useFavoriteProjects";
import Button from "@/components/ui/Button";
import { DeleteConfirmDialog } from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/ui/EmptyState";
import {
  FilterLayer,
  ToolLayer,
  ViewPanel,
  ViewRow,
  ViewSwitchRow,
  type FilterCategory,
  type FilterDraft,
} from "@/components/ui/FilterPanel";
import { CalendarIcon, GoalIcon, PlusIcon, ProjectIcon, TagIcon } from "@/components/ui/icon";
import {
  AppliedFilters,
  FilterButton,
  ViewButton,
  type AppliedFilter,
} from "@/components/ui/ListToolbar";
import PageTitle from "@/components/ui/PageTitle";
import Segmented from "@/components/ui/Segmented";
import Select from "@/components/ui/Select";
import Tabs from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";

import { NOT_FOUND_TITLE, TOAST_TEXT } from "@/content/ui";
import { getGoals } from "@/features/goals/api/goals";
import GoalAddDrawer from "@/features/goals/drawers/GoalAddDrawer";
import GoalDetailDrawer from "@/features/goals/drawers/GoalDetailDrawer";
import { useGoalMutations } from "@/features/goals/hooks/useGoalMutations";
import { getGoalStats, type GoalStatusFilter } from "@/features/goals/list/goalListModel";
import GoalRow from "@/features/goals/list/GoalRow";
import { getProjects } from "@/features/projects/api/projects";
import {
  GOAL_STATUS_BADGE,
  makeDueFallbackLookup,
  makeProjectStatusLookup,
} from "@/features/projects/detail/projectOverviewModel";
import { isProjectItemsLocked } from "@/features/projects/utils/projectUtils";
import { getTasks } from "@/features/tasks/api/tasks";

import { useIsClient } from "@/hooks/useIsClient";
import { toDateKey } from "@/lib/date";
import { projectColorVar } from "@/lib/projectPalette";
import { getNewProjectPath } from "@/lib/projectRoutes";
import { goalQueryKeys, projectQueryKeys, taskQueryKeys } from "@/lib/queryKeys";

import type { Goal, GoalStatus } from "@/features/goals/types/goal";

export type GoalsScope = "all" | "main" | "favorites";
type GoalGroup = "project" | "status" | "none";

const GROUP_OPTIONS: { value: GoalGroup; label: string }[] = [
  { value: "project", label: "프로젝트" },
  { value: "status", label: "상태" },
  { value: "none", label: "없음" },
];
// 정렬은 보드에 보이는 기본값 하나만 — 나머지 항목은 정할 것 (CHANGES-1201 M-2)
const SORT_OPTIONS = [{ value: "due", label: "마감일 빠른 순" }];
const STATUS_ORDER: GoalStatus[] = ["IN_PROGRESS", "NOT_STARTED", "COMPLETED"];

const SCOPE_TABS = [
  { key: "all", label: "전체", href: "/goals" },
  { key: "main", label: "메인 프로젝트", shortLabel: "메인", href: "/goals/main" },
  { key: "favorites", label: "즐겨찾기", href: "/goals/favorites" },
];

/**
 * 전체 목표 (REBUILD 3-4 · 보드 09 ~ 09-g · T · M 09).
 * 웹: 본문 최대 1280 · 40/40/64 · 사이 24, 제목 「목표」 → 탭(전체 · 메인 프로젝트 · 즐겨찾기) →
 * 도구 줄(상태 칩 · ─ · [필터 n] · [보기]) → 칩 줄 → 묶음(프로젝트 · 상태 · 없음)별 목표 줄.
 * 태블릿 · 모바일: 제목은 헤더로, 같은 도구 줄(필터 · 보기는 아이콘 36 → 태블릿 팝오버 · 모바일 바텀시트 · CHANGES-1201 M · M-5).
 * 주소 `?goal=id`면 그 목표 상세를 연다.
 */
export default function GoalsScreen({ scope }: { scope: GoalsScope }) {
  return (
    <div className="min-h-full bg-[var(--bg)]">
      <Suspense fallback={null}>
        <GoalsBody scope={scope} />
      </Suspense>
    </div>
  );
}

function GoalsBody({ scope }: { scope: GoalsScope }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const isClient = useIsClient();
  const favoriteIds = useFavoriteProjectIds();
  const viewRef = useRef<HTMLButtonElement>(null);
  const filterRef = useRef<HTMLButtonElement>(null);
  const [status, setStatus] = useState<GoalStatusFilter>("all");
  const [lateOnly, setLateOnly] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [group, setGroup] = useState<GoalGroup>("project");
  const [hideDone, setHideDone] = useState(false);
  const [panel, setPanel] = useState<"view" | "filter" | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(searchParams.get("new") === "1");
  const [deleteTarget, setDeleteTarget] = useState<Goal | null>(null);
  const { updateGoalAsync, deleteGoalAsync, restoreGoalAsync } = useGoalMutations();

  const { data: goals = [], isLoading } = useQuery({
    queryKey: goalQueryKeys.list("all"),
    queryFn: () => getGoals("all"),
  });
  const { data: tasks = [] } = useQuery({
    queryKey: taskQueryKeys.list("all"),
    queryFn: () => getTasks("all"),
  });
  const { data: projects = [], isLoading: isProjectsLoading } = useQuery({
    queryKey: projectQueryKeys.all,
    queryFn: getProjects,
  });

  const today = toDateKey(new Date());
  const projectOf = (goal: Goal) => projects.find((project) => project.id === goal.projectId);
  const statusOfProject = makeProjectStatusLookup(projects);
  const dueFallback = makeDueFallbackLookup(projects, goals);
  const scoped = goals.filter((goal) => {
    if (scope === "main") {
      return Boolean(projectOf(goal)?.isMain);
    }
    if (scope === "favorites") {
      return isClient && goal.projectId != null && favoriteIds.includes(goal.projectId);
    }
    return true;
  });
  const lateOf = (goal: Goal) =>
    getGoalStats(goal, tasks, today, statusOfProject(goal.projectId), dueFallback.goal(goal))
      .lateDays;
  const count = (key: GoalStatusFilter) =>
    scoped.filter((goal) => key === "all" || goal.status === key).length;
  // 상태 칩은 세 기기 같음: 전체 · 진행 중 · 계획 · 완료 (보드 09 · T · M 09 · CHANGES-1201 I)
  const statusItems = [
    { value: "all" as const, label: "전체", count: count("all") },
    { value: "IN_PROGRESS" as const, label: "진행 중", count: count("IN_PROGRESS") },
    { value: "NOT_STARTED" as const, label: "계획", count: count("NOT_STARTED") },
    { value: "COMPLETED" as const, label: "완료", count: count("COMPLETED") },
  ];
  const lateCount = scoped.filter((goal) => lateOf(goal) != null).length;
  // 필터 조건으로 거르기 — 지금 목록과 모바일 시트의 [결과 n개 보기](적용 전 값)가 같이 쓴다
  const pick = (filter: { projectIds: string[]; tags: string[]; lateOnly: boolean }) =>
    scoped
      .filter((goal) => status === "all" || goal.status === status)
      .filter((goal) => !filter.lateOnly || lateOf(goal) != null)
      .filter(
        (goal) => filter.tags.length === 0 || goal.tags.some((tag) => filter.tags.includes(tag)),
      )
      .filter(
        (goal) =>
          filter.projectIds.length === 0 ||
          filter.projectIds.includes(String(goal.projectId ?? "")),
      )
      .filter((goal) => !hideDone || goal.status !== "COMPLETED");
  const countWith = (draft: FilterDraft) =>
    pick({
      projectIds: draft.project ?? [],
      tags: draft.tag ?? [],
      lateOnly: (draft.due ?? []).includes("late"),
    }).length;
  const visible = pick({ projectIds, tags, lateOnly }).sort((a, b) =>
    (a.endDate || "9").localeCompare(b.endDate || "9"),
  );
  const isFiltered = status !== "all" || lateOnly || tags.length > 0 || projectIds.length > 0;
  const isViewDefault = group === "project" && !hideDone;
  // 목표가 0개면 거를 것이 없다: 도구 줄 · 탭을 못 누르게 하고 조건은 기본값으로 (첫 목표가 가려지지 않게)
  const isEmpty = !isLoading && goals.length === 0;
  if (isEmpty && (isFiltered || !isViewDefault || panel != null)) {
    setStatus("all");
    setLateOnly(false);
    setTags([]);
    setProjectIds([]);
    setGroup("project");
    setHideDone(false);
    setPanel(null);
  }
  const openGoalId = Number(searchParams.get("goal")) || null;
  const openGoal = goals.find((goal) => goal.id === openGoalId) ?? null;
  const subtitle = `${scoped.length}개 중 ${count("IN_PROGRESS")}개 진행 중`;

  // 없는 목표 주소(/goals/1/999 → ?goal=999)는 목록 대신 「찾을 수 없음」 (위치 「목표 / 찾을 수 없음」)
  const isGoalMissing = !isLoading && openGoalId != null && !openGoal;
  // 프로젝트가 하나도 없으면 목표를 만들 곳이 없다
  const hasNoProjects = !isLoading && !isProjectsLoading && projects.length === 0 && !scoped.length;

  usePageMeta(
    isGoalMissing ? NOT_FOUND_TITLE : "목표",
    isGoalMissing ? undefined : subtitle,
    isGoalMissing ? "/goals" : undefined,
  );

  const setOpenGoal = (goalId: number | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (goalId) {
      params.set("goal", String(goalId));
    } else {
      params.delete("goal");
    }
    const query = params.toString();
    router.replace(query ? `?${query}` : "?", { scroll: false });
  };

  const sections: { key: string; head?: ReactNode; projectId?: number; items: Goal[] }[] =
    group === "none"
      ? [{ key: "all", items: visible }]
      : group === "status"
        ? STATUS_ORDER.map((key) => ({
            key,
            head: <strong className="text-sm">{GOAL_STATUS_BADGE[key].label}</strong>,
            items: visible.filter((goal) => goal.status === key),
          })).filter((section) => section.items.length > 0)
        : [...new Set(visible.map((goal) => goal.projectId ?? 0))].map((projectId) => {
            const project = projects.find((item) => item.id === projectId);
            return {
              key: String(projectId),
              projectId: project?.id,
              head: project ? (
                <>
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ background: projectColorVar(project.color) }}
                  />
                  <strong className="max-w-[60%] truncate text-sm">{project.name}</strong>
                </>
              ) : (
                <strong className="text-sm">프로젝트 없음</strong>
              ),
              items: visible.filter((goal) => (goal.projectId ?? 0) === projectId),
            };
          });

  const complete = async (goal: Goal) => {
    await updateGoalAsync({
      ...goal,
      status: "COMPLETED",
      teamId: projectOf(goal)?.teamId ?? null,
    });
    toast(TOAST_TEXT.goalCompleted, {
      undo: () => void updateGoalAsync({ ...goal, teamId: projectOf(goal)?.teamId ?? null }),
    });
  };

  const remove = async (goal: Goal) => {
    const removed = await deleteGoalAsync(goal.id);
    toast(TOAST_TEXT.deleted, { undo: () => void restoreGoalAsync(removed) });
  };

  // 필터 2단계 분류 (보드 09f): 프로젝트 · 태그 · 마감. 상태 칸 · 묶기는 따로
  const allTags = [...new Set(scoped.flatMap((goal) => goal.tags))];
  const categories: FilterCategory[] = [
    {
      key: "project",
      label: "프로젝트",
      icon: <ProjectIcon size={16} aria-hidden />,
      options: projects.map((project) => ({
        value: String(project.id),
        label: project.name,
        count: scoped.filter((goal) => goal.projectId === project.id).length,
        leading: (
          <span
            aria-hidden
            className="size-2 shrink-0 rounded-full"
            style={{ background: projectColorVar(project.color) }}
          />
        ),
      })),
      selected: projectIds,
      onChange: setProjectIds,
    },
    {
      key: "tag",
      label: "태그",
      icon: <TagIcon size={16} aria-hidden />,
      options: allTags.map((tag) => ({
        value: tag,
        label: tag,
        count: scoped.filter((goal) => goal.tags.includes(tag)).length,
      })),
      selected: tags,
      onChange: setTags,
    },
    {
      key: "due",
      label: "마감",
      icon: <CalendarIcon size={16} aria-hidden />,
      // 마감 값은 지금 있는 「마감 지남」 하나 (나머지 값은 정할 것)
      options: [{ value: "late", label: "마감 지남", count: lateCount }],
      selected: lateOnly ? ["late"] : [],
      onChange: (values) => setLateOnly(values.includes("late")),
    },
  ];
  const applied: AppliedFilter[] = categories.flatMap((category) =>
    category.selected.map((value) => {
      const option = category.options.find((item) => item.value === value);
      return {
        key: `${category.key}-${value}`,
        label: `${category.label}: ${option?.label ?? value}`,
        name: `${category.label} ${option?.label ?? value}`,
        onRemove: () => category.onChange(category.selected.filter((item) => item !== value)),
      };
    }),
  );
  // 필터 · 칩 줄의 「초기화」: 조건만. 상태 칸 · 묶기는 그대로
  const resetCondition = () => {
    setLateOnly(false);
    setTags([]);
    setProjectIds([]);
  };
  const resetFilters = () => {
    setStatus("all");
    resetCondition();
  };
  const resetView = () => {
    setGroup("project");
    setHideDone(false);
  };

  if (isGoalMissing) {
    return (
      <div className="mx-auto flex w-full max-w-320 flex-col gap-3 px-4 pt-6 pb-8 md:px-6 md:pt-8 lg:gap-6 lg:px-10 lg:pt-10 lg:pb-16">
        <EmptyState
          icon={<GoalIcon size={48} />}
          title="목표를 찾을 수 없어요"
          text="지워졌거나 주소가 바뀌었을 수 있어요."
          actions={
            <Button href="/goals" variant="primary">
              목표 목록으로
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-320 flex-col gap-3 px-4 pt-6 pb-8 md:px-6 md:pt-8 lg:gap-6 lg:px-10 lg:pt-10 lg:pb-16">
      <HeaderActions>
        <Button
          variant="primary"
          size="sm"
          className="max-lg:hidden"
          onClick={() => setIsAddOpen(true)}
        >
          <PlusIcon size={16} aria-hidden />
          추가
        </Button>
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          aria-label="새로 만들기"
          className="lg:hidden"
          onClick={() => setIsAddOpen(true)}
        >
          <PlusIcon size={18} aria-hidden />
        </Button>
      </HeaderActions>

      {/* 제목 아래 숫자 요약 줄은 뺐다 (F-2 · 보드 PR-LW-09) */}
      <PageTitle className="max-lg:hidden">목표</PageTitle>

      <Tabs
        label="목표 범위"
        value={isEmpty ? "all" : scope}
        items={SCOPE_TABS}
        disabled={isEmpty}
        className="max-lg:-mx-4 max-lg:px-4"
      />

      {/* 도구 줄 (보드 09 · CHANGES-1201 M-1): 왼쪽 상태 칩 · 오른쪽 [필터 n] [보기]. 태블릿 · 모바일은 아이콘 36 */}
      <div className="flex items-center gap-2">
        <Segmented
          label="목표 상태"
          value={status}
          onChange={setStatus}
          disabled={isEmpty}
          items={statusItems}
        />
        <span className="flex-1" />
        <FilterButton
          ref={filterRef}
          count={applied.length}
          isOpen={panel === "filter"}
          disabled={isEmpty}
          onClick={() => setPanel(panel === "filter" ? null : "filter")}
        />
        <ViewButton
          ref={viewRef}
          isOpen={panel === "view"}
          disabled={isEmpty}
          onClick={() => setPanel(panel === "view" ? null : "view")}
        />
      </div>
      <AppliedFilters items={applied} onReset={resetCondition} />

      {isLoading ? null : hasNoProjects ? (
        <EmptyState
          icon={<GoalIcon size={48} />}
          title="먼저 프로젝트를 추가해 주세요"
          actions={
            <Button href={getNewProjectPath()} variant="primary">
              <PlusIcon size={16} aria-hidden />
              프로젝트 추가
            </Button>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<GoalIcon size={48} />}
          title={scoped.length ? "조건에 맞는 목표가 없어요" : "아직 목표가 없어요"}
          // 데이터 없음은 제목만 (Guide 14 · CHANGES-1201 M-26)
          text={scoped.length ? "필터를 바꿔 보세요." : undefined}
          actions={
            isFiltered ? (
              <Button onClick={resetFilters}>필터 초기화</Button>
            ) : (
              <Button variant="primary" onClick={() => setIsAddOpen(true)}>
                <PlusIcon size={16} aria-hidden />
                목표 추가
              </Button>
            )
          }
        />
      ) : (
        sections.map((section) => (
          <section key={section.key} className="flex flex-col lg:gap-2">
            {section.head ? (
              <div className="flex min-w-0 items-center gap-2 max-lg:pb-2">
                {section.head}
                <span className="shrink-0 text-xs text-[var(--t3)]">{section.items.length}개</span>
                <span className="flex-1" />
                {section.projectId ? (
                  <Button
                    variant="ghost"
                    size="xs"
                    href={`/projects/${section.projectId}?tab=goals`}
                    className="max-lg:hidden"
                  >
                    프로젝트 보기
                  </Button>
                ) : null}
              </div>
            ) : null}
            <ul className="flex flex-col lg:gap-2">
              {section.items.map((goal) => (
                <GoalRow
                  key={goal.id}
                  goal={goal}
                  stats={getGoalStats(
                    goal,
                    tasks,
                    today,
                    statusOfProject(goal.projectId),
                    dueFallback.goal(goal),
                  )}
                  onOpen={() => setOpenGoal(goal.id)}
                  isSelected={goal.id === openGoalId}
                  onComplete={() => void complete(goal)}
                  onDelete={() => setDeleteTarget(goal)}
                  isLocked={isProjectItemsLocked(projectOf(goal))}
                />
              ))}
            </ul>
          </section>
        ))
      )}

      <FilterLayer
        isOpen={panel === "filter"}
        onClose={() => setPanel(null)}
        anchorRef={filterRef}
        categories={categories}
        countWith={countWith}
      />
      <ToolLayer
        isOpen={panel === "view"}
        onClose={() => setPanel(null)}
        anchorRef={viewRef}
        title="보기"
        width={280}
        kind="view"
        resultCount={visible.length}
        onReset={resetView}
        isResetDisabled={isViewDefault}
      >
        <ViewPanel onReset={resetView} isDefault={isViewDefault}>
          <ViewRow label="묶기">
            <Select
              size="sm"
              label="묶기"
              value={group}
              onChange={setGroup}
              options={GROUP_OPTIONS}
            />
          </ViewRow>
          <ViewRow label="정렬">
            <Select
              size="sm"
              label="정렬"
              value="due"
              onChange={() => undefined}
              options={SORT_OPTIONS}
            />
          </ViewRow>
          <ViewSwitchRow label="완료 항목 숨기기" checked={hideDone} onChange={setHideDone} />
        </ViewPanel>
      </ToolLayer>

      <GoalAddDrawer
        isOpen={isAddOpen}
        onClose={() => {
          setIsAddOpen(false);
          // 단축키 · 통합 검색에서 온 ?new=1은 닫으면 지운다
          if (searchParams.get("new")) {
            router.replace("?", { scroll: false });
          }
        }}
        projectId={null}
      />
      <GoalDetailDrawer goal={openGoal} tasks={tasks} onClose={() => setOpenGoal(null)} />
      <DeleteConfirmDialog
        target="목표"
        isOpen={deleteTarget != null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          const target = deleteTarget;
          setDeleteTarget(null);
          if (target) {
            void remove(target);
          }
        }}
      />
    </div>
  );
}
