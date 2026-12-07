"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { HeaderActions } from "@/components/shell/HeaderActions";
import { usePageMeta } from "@/components/shell/PageMeta";
import { useFavoriteProjectIds } from "@/components/shell/useFavoriteProjects";
import Button from "@/components/ui/Button";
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
import {
  BackIcon,
  CalendarIcon,
  ForwardIcon,
  GoalIcon,
  PlusIcon,
  PriorityIcon,
  ProjectIcon,
  TaskIcon,
} from "@/components/ui/icon";
import {
  AppliedFilters,
  FilterButton,
  ViewButton,
  type AppliedFilter,
} from "@/components/ui/ListToolbar";
import PageTitle from "@/components/ui/PageTitle";
import Select from "@/components/ui/Select";
import Tabs from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { useIsCompact } from "@/components/ui/useLayer";

import { TOAST_TEXT } from "@/content/ui";
import { getGoals } from "@/features/goals/api/goals";
import { getProjects } from "@/features/projects/api/projects";
import {
  makeDueFallbackLookup,
  makeProjectStatusLookup,
} from "@/features/projects/detail/projectOverviewModel";
import {
  getProjectEditLockTip,
  isProjectItemsLocked,
} from "@/features/projects/utils/projectUtils";
import { getTasks } from "@/features/tasks/api/tasks";
import TaskAddDrawer from "@/features/tasks/drawers/TaskAddDrawer";
import TaskDetailDrawer from "@/features/tasks/drawers/TaskDetailDrawer";
import { useTaskMutations } from "@/features/tasks/hooks/useTaskMutations";
import TaskQuickAdd, { type QuickTaskInput } from "@/features/tasks/list/TaskQuickAdd";
import {
  TASK_BUCKETS,
  TASK_PRIORITY_LABEL,
  TASK_PRIORITY_ORDER,
  getTaskBucket,
} from "@/features/tasks/taskModel";
import {
  TaskBoardView,
  TaskCalendarView,
  TaskListView,
  type TaskGroupBy,
  type TaskViewHandlers,
} from "@/features/tasks/views/TaskViews";

import { useIsClient } from "@/hooks/useIsClient";
import { cn } from "@/lib/cn";
import { toDateKey } from "@/lib/date";
import { projectColorVar } from "@/lib/projectPalette";
import { getNewProjectPath } from "@/lib/projectRoutes";
import { goalQueryKeys, projectQueryKeys, taskQueryKeys } from "@/lib/queryKeys";

import type { Task, TaskStatus } from "@/features/tasks/types/task";

type TaskView = "board" | "list" | "calendar";

const VIEW_OPTIONS: { value: TaskView; label: string }[] = [
  { value: "list", label: "목록" },
  { value: "board", label: "보드" },
  { value: "calendar", label: "캘린더" },
];

const GROUP_OPTIONS: { value: TaskGroupBy; label: string }[] = [
  { value: "due", label: "마감" },
  { value: "status", label: "상태" },
  { value: "project", label: "프로젝트" },
  { value: "none", label: "없음" },
];

// 정렬은 보드에 보이는 기본값 하나만 둔다 — 나머지 항목은 정할 것 (CHANGES-1201 M-2 「방향 포함 5개」)
const SORT_OPTIONS = [{ value: "due", label: "마감일 빠른 순" }];

// 마감 필터 값 = 목록 마감 묶음 (완료 빼고)
const DUE_FILTERS = TASK_BUCKETS.filter((bucket) => bucket.key !== "done");

// 빠른 입력으로 만드는 태스크 id (옛 화면 CreateTaskButton과 같은 방식, 목업 저장)
const createTaskId = () => Date.now();

const shiftMonth = (month: string, step: number) => {
  const [year, index] = month.split("-").map(Number);
  const date = new Date(year, index - 1 + step, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

// 마감 빠른 순 (마감 없는 것은 끝)
const byDue = (a: Task, b: Task) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999");

/**
 * 전체 태스크 (REBUILD 3-5 · 보드 10 · CHANGES-1201 L · M).
 * 제목 → 탭 → 빠른 추가 카드(펼침) → 도구 줄(오른쪽 [필터 n] [보기] · 태블릿 · 모바일은 아이콘 36) → 칩 줄 →
 * 목록(묶음 판 + 흰 줄 카드) / 보드 / 캘린더. 필터 · 보기는 웹 · 태블릿 팝오버, 모바일 바텀시트. 태블릿 · 모바일은 늘 목록.
 */
export type TasksScope = "all" | "main" | "favorites";

// 탭 「전체 · 메인 프로젝트 · 즐겨찾기」 — 목표 화면과 같은 방식 (보드 MM-W-04 · CHANGES-1130 K)
const SCOPE_TABS = [
  { key: "all", label: "전체", href: "/tasks" },
  { key: "main", label: "메인 프로젝트", shortLabel: "메인", href: "/tasks/main" },
  { key: "favorites", label: "즐겨찾기", href: "/tasks/favorites" },
];

export default function TasksScreen({ scope = "all" }: { scope?: TasksScope }) {
  return (
    <Suspense fallback={null}>
      <TasksBody scope={scope} />
    </Suspense>
  );
}

function TasksBody({ scope }: { scope: TasksScope }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isClient = useIsClient();
  const isCompact = useIsCompact();
  const favoriteIds = useFavoriteProjectIds();
  const toast = useToast();
  const queryClient = useQueryClient();
  const viewRef = useRef<HTMLButtonElement>(null);
  const filterRef = useRef<HTMLButtonElement>(null);
  const today = toDateKey(new Date());
  const [view, setView] = useState<TaskView>("list");
  const [groupBy, setGroupBy] = useState<TaskGroupBy>("due");
  const [hideDone, setHideDone] = useState(false);
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [goalIds, setGoalIds] = useState<string[]>([]);
  const [priorities, setPriorities] = useState<string[]>([]);
  const [dues, setDues] = useState<string[]>([]);
  const [panel, setPanel] = useState<"view" | "filter" | null>(null);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [addPreset, setAddPreset] = useState<{ status?: TaskStatus; dueDate?: string } | null>(
    null,
  );
  const [openTaskId, setOpenTaskId] = useState<number | null>(null);
  // 통합 검색 · 단축키에서 온 주소: ?new=1 태스크 추가 · ?task=id 상세
  const [handledQuery, setHandledQuery] = useState("");
  const queryKey = searchParams.toString();
  if (queryKey && queryKey !== handledQuery) {
    setHandledQuery(queryKey);
    if (searchParams.get("new") === "1") {
      setAddPreset({});
    }
    const taskParam = Number(searchParams.get("task"));
    if (taskParam) {
      setOpenTaskId(taskParam);
    }
  }
  const clearQuery = () => {
    if (searchParams.toString()) {
      router.replace(SCOPE_TABS.find((tab) => tab.key === scope)?.href ?? "/tasks", {
        scroll: false,
      });
    }
  };

  const { data: allTasks = [], isLoading } = useQuery({
    queryKey: taskQueryKeys.list("all"),
    queryFn: () => getTasks("all"),
  });
  const { data: goals = [] } = useQuery({
    queryKey: goalQueryKeys.list("all"),
    queryFn: () => getGoals("all"),
  });
  const { data: projects = [], isLoading: isProjectsLoading } = useQuery({
    queryKey: projectQueryKeys.all,
    queryFn: getProjects,
  });
  const { updateTaskMutation, deleteTaskMutation, createTaskMutation, restoreTaskMutation } =
    useTaskMutations("all");
  const statusOfProject = makeProjectStatusLookup(projects);
  const dueFallback = makeDueFallbackLookup(projects, goals);
  // 메인 프로젝트 탭 = 메인 프로젝트의 태스크만 · 즐겨찾기 탭 = 즐겨찾기 프로젝트의 태스크 (보드 MM-W-04)
  const tasks = allTasks.filter((task) => {
    if (scope === "main") {
      return Boolean(projects.find((project) => project.id === task.projectId)?.isMain);
    }
    if (scope === "favorites") {
      return isClient && favoriteIds.includes(task.projectId);
    }
    return true;
  });
  const bucketOf = (task: Task) =>
    getTaskBucket(task, today, statusOfProject(task.projectId), dueFallback.task(task));

  // 필터 조건으로 거르기 — 지금 목록과 모바일 시트의 [결과 n개 보기](적용 전 값)가 같이 쓴다
  const pick = (filter: {
    projectIds: string[];
    goalIds: string[];
    priorities: string[];
    dues: string[];
  }) =>
    tasks
      .filter(
        (task) =>
          filter.projectIds.length === 0 || filter.projectIds.includes(String(task.projectId)),
      )
      .filter(
        (task) => filter.goalIds.length === 0 || filter.goalIds.includes(String(task.goalId ?? "")),
      )
      .filter((task) => filter.priorities.length === 0 || filter.priorities.includes(task.priority))
      .filter((task) => filter.dues.length === 0 || filter.dues.includes(bucketOf(task)));
  const countWith = (draft: FilterDraft) =>
    pick({
      projectIds: draft.project ?? [],
      goalIds: draft.goal ?? [],
      priorities: draft.priority ?? [],
      dues: draft.due ?? [],
    }).filter((task) => !hideDone || task.status !== "DONE").length;
  const visible = pick({ projectIds, goalIds, priorities, dues }).sort(byDue);
  const openTask = allTasks.find((task) => task.id === openTaskId) ?? null;
  const resultCount = hideDone
    ? visible.filter((task) => task.status !== "DONE").length
    : visible.length;

  // 필터 2단계 분류 (보드 PR-LW-10c · 10d): 프로젝트 · 목표 · 우선순위 · 마감
  const categories: FilterCategory[] = [
    {
      key: "project",
      label: "프로젝트",
      icon: <ProjectIcon size={16} aria-hidden />,
      options: projects.map((project) => ({
        value: String(project.id),
        label: project.name,
        count: tasks.filter((task) => task.projectId === project.id).length,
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
      key: "goal",
      label: "목표",
      icon: <GoalIcon size={16} aria-hidden />,
      options: goals.map((goal) => ({
        value: String(goal.id),
        label: goal.title,
        count: tasks.filter((task) => task.goalId === goal.id).length,
      })),
      selected: goalIds,
      onChange: setGoalIds,
    },
    {
      key: "priority",
      label: "우선순위",
      icon: <PriorityIcon size={16} aria-hidden />,
      options: TASK_PRIORITY_ORDER.map((priority) => ({
        value: priority,
        label: TASK_PRIORITY_LABEL[priority],
        count: tasks.filter((task) => task.priority === priority).length,
      })),
      selected: priorities,
      onChange: setPriorities,
    },
    {
      key: "due",
      label: "마감",
      icon: <CalendarIcon size={16} aria-hidden />,
      options: DUE_FILTERS.map((bucket) => ({
        value: bucket.key,
        label: bucket.label,
        count: tasks.filter((task) => bucketOf(task) === bucket.key).length,
      })),
      selected: dues,
      onChange: setDues,
    },
  ];
  // 도구 줄 아래 칩 줄 · [필터 n] 배지 · 결과 없음 설명이 같은 목록을 쓴다 (보드 10d · TL-W-J)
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
  const isFiltered = applied.length > 0;
  const resetFilters = () => {
    setProjectIds([]);
    setGoalIds([]);
    setPriorities([]);
    setDues([]);
  };
  const isViewDefault = view === "list" && groupBy === "due" && !hideDone;
  const resetView = () => {
    setView("list");
    setGroupBy("due");
    setHideDone(false);
  };
  // 태스크가 0개면 거를 것이 없다: 도구 줄을 못 누르게 하고 조건 · 보기는 기본값으로 (첫 태스크가 가려지지 않게)
  const isEmpty = !isLoading && allTasks.length === 0;
  if (isEmpty && (isFiltered || !isViewDefault || panel != null)) {
    resetFilters();
    resetView();
    setPanel(null);
  }
  // 프로젝트가 하나도 없으면 태스크를 만들 곳이 없다
  const hasNoProjects =
    !isLoading && !isProjectsLoading && projects.length === 0 && allTasks.length === 0;
  const refresh = () => queryClient.invalidateQueries({ queryKey: projectQueryKeys.all });
  // 태블릿 · 모바일은 늘 목록 (보드 T · M 10)
  const shownView: TaskView = isCompact ? "list" : view;

  // 태블릿 · 모바일 헤더도 요약 없이 (F-2 · 보드 PR-LT-10 · PR-LM-10)
  usePageMeta("태스크");

  const handlers: TaskViewHandlers = {
    selectedTaskId: openTaskId,
    projectStatusOf: (task) => statusOfProject(task.projectId),
    dueFallbackOf: (task) => dueFallback.task(task),
    editLockOf: (task) => {
      const project = projects.find((item) => item.id === task.projectId);
      return isProjectItemsLocked(project) ? { tip: getProjectEditLockTip(project) } : null;
    },
    onOpen: (task) => setOpenTaskId(task.id),
    onToggleDone: (task) => {
      const isCompleting = task.status !== "DONE";
      void updateTaskMutation
        .mutateAsync({ ...task, status: isCompleting ? "DONE" : "TODO" })
        .then(() => {
          void refresh();
          // 완료하면 되돌리기 토스트 (보드 S5 · 프로토타입 tcheck)
          if (isCompleting) {
            toast(TOAST_TEXT.taskCompleted, {
              undo: () => void updateTaskMutation.mutateAsync(task).then(refresh),
            });
          }
        });
    },
    onMove: (task, status) =>
      void updateTaskMutation.mutateAsync({ ...task, status }).then(refresh),
    onDelete: (task) =>
      void deleteTaskMutation.mutateAsync(task.id).then(() => {
        void refresh();
        setOpenTaskId(null);
        toast(TOAST_TEXT.deleted, {
          undo: () => void restoreTaskMutation.mutateAsync(task).then(refresh),
        });
      }),
    onAdd: (preset) => setAddPreset(preset),
  };

  // 빠른 추가 카드 (CHANGES-1201 L-2): 고른 프로젝트 · 마감일 · 우선순위로 만든다 (안 고르면 프로젝트 없음 · 마감 없음 · 보통)
  const quickAdd = (input: QuickTaskInput) => {
    const task: Task = {
      id: createTaskId(),
      projectId: input.projectId ?? 0,
      title: input.title,
      description: "",
      status: "TODO",
      priority: input.priority ?? "MEDIUM",
      dueDate: input.dueDate,
      createdBy: 0,
      order: allTasks.length,
    };
    return (
      createTaskMutation
        .mutateAsync(task)
        // 목록에 바로 보여 토스트는 띄우지 않는다 (Guide ⑤ 토스트 없음 · 실패만 알림)
        .then(() => void refresh())
        .catch((error: unknown) =>
          toast(error instanceof Error && error.message ? error.message : TOAST_TEXT.saveFailed),
        )
    );
  };

  return (
    <div className="min-h-full bg-[var(--bg)]">
      <div className="mx-auto flex w-full max-w-320 flex-col gap-3 px-4 pt-6 pb-8 md:px-6 md:pt-8 lg:gap-6 lg:px-10 lg:pt-10 lg:pb-16">
        <HeaderActions>
          <Button
            variant="primary"
            size="sm"
            className="max-lg:hidden"
            onClick={() => setAddPreset({})}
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
            onClick={() => setAddPreset({})}
          >
            <PlusIcon size={18} aria-hidden />
          </Button>
        </HeaderActions>

        {/* 제목 아래 숫자 요약 줄은 뺐다 (F-2 · 보드 PR-LW-10) */}
        <PageTitle className="max-lg:hidden">태스크</PageTitle>

        <Tabs
          label="태스크 범위"
          value={isEmpty ? "all" : scope}
          items={SCOPE_TABS}
          disabled={isEmpty}
          className="max-lg:-mx-4 max-lg:px-4"
        />

        {/* 빠른 추가 = 펼치는 카드 · 필터 · 보기 줄 위 (CHANGES-1201 L-2). 웹은 목록 보기에서만 */}
        {hasNoProjects ? null : (
          <div className={cn(shownView !== "list" && "hidden")}>
            <TaskQuickAdd projects={projects} onAdd={quickAdd} />
          </div>
        )}

        {/* 도구 줄 (CHANGES-1201 M-1): 왼쪽 비움(캘린더는 달 이동) · 오른쪽 [필터](배지) [보기]. 태블릿 · 모바일은 아이콘 36 */}
        <div className="flex items-center gap-2">
          {shownView === "calendar" ? (
            <div className="flex items-center gap-2">
              <strong className="text-base">
                {Number(month.slice(0, 4))}년 {Number(month.slice(5))}월
              </strong>
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                aria-label="이전 달"
                onClick={() => setMonth(shiftMonth(month, -1))}
              >
                <BackIcon size={18} aria-hidden />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                aria-label="다음 달"
                onClick={() => setMonth(shiftMonth(month, 1))}
              >
                <ForwardIcon size={18} aria-hidden />
              </Button>
              <Button size="xs" onClick={() => setMonth(today.slice(0, 7))}>
                오늘
              </Button>
            </div>
          ) : null}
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
        <AppliedFilters items={applied} onReset={resetFilters} />

        {hasNoProjects ? (
          <EmptyState
            icon={<TaskIcon size={48} />}
            title="먼저 프로젝트를 추가해 주세요"
            actions={
              <Button href={getNewProjectPath()} variant="primary">
                <PlusIcon size={16} aria-hidden />
                프로젝트 추가
              </Button>
            }
          />
        ) : isEmpty ? (
          // 태스크 0개: 점선 빈 상태 · 버튼 없음 (빠른 입력 · 헤더 [+ 추가]가 살아 있음 · 보드 PR-L?-100)
          <EmptyState icon={<TaskIcon size={48} />} title="아직 태스크가 없어요" />
        ) : shownView === "list" ? (
          <TaskListView
            tasks={visible}
            goals={goals}
            today={today}
            projects={projects}
            showProject
            groupBy={groupBy}
            hideDone={hideDone}
            isFiltered={isFiltered}
            filterSummary={applied.map((item) => item.name).join(" · ")}
            onResetFilters={resetFilters}
            {...handlers}
          />
        ) : shownView === "board" ? (
          <TaskBoardView
            tasks={hideDone ? visible.filter((task) => task.status !== "DONE") : visible}
            goals={goals}
            today={today}
            {...handlers}
          />
        ) : (
          <TaskCalendarView
            tasks={hideDone ? visible.filter((task) => task.status !== "DONE") : visible}
            goals={goals}
            today={today}
            month={month}
            {...handlers}
          />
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
          resultCount={resultCount}
          onReset={resetView}
          isResetDisabled={isViewDefault}
        >
          <ViewPanel onReset={resetView} isDefault={isViewDefault}>
            <ViewRow label="보기 방식">
              <Select
                size="sm"
                label="보기 방식"
                value={shownView}
                onChange={setView}
                // 태블릿 · 모바일은 늘 목록
                options={isCompact ? VIEW_OPTIONS.slice(0, 1) : VIEW_OPTIONS}
              />
            </ViewRow>
            {/* 묶기는 목록일 때만 (M-2) */}
            {shownView === "list" ? (
              <ViewRow label="묶기">
                <Select
                  size="sm"
                  label="묶기"
                  value={groupBy}
                  onChange={setGroupBy}
                  options={GROUP_OPTIONS}
                />
              </ViewRow>
            ) : null}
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

        <TaskAddDrawer
          projectId={null}
          goals={goals}
          preset={addPreset}
          onClose={() => {
            setAddPreset(null);
            clearQuery();
          }}
          count={tasks.length}
        />
        <TaskDetailDrawer
          task={openTask}
          projectName={
            projects.find((project) => project.id === openTask?.projectId)?.name ?? "프로젝트 없음"
          }
          goals={goals.filter((goal) => goal.projectId === openTask?.projectId)}
          onClose={() => {
            setOpenTaskId(null);
            clearQuery();
          }}
          onDelete={handlers.onDelete}
        />
      </div>
    </div>
  );
}
