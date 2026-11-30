"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { HeaderActions } from "@/components/shell/HeaderActions";
import { usePageMeta } from "@/components/shell/PageMeta";
import { useFavoriteProjectIds } from "@/components/shell/useFavoriteProjects";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Checkbox from "@/components/ui/Checkbox";
import EmptyState from "@/components/ui/EmptyState";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  ListChecks,
  Plus,
} from "@/components/ui/icon";
import {
  AppliedFilters,
  FilterButton,
  FilterFooter,
  FilterSwitchRow,
  ViewButton,
  type AppliedFilter,
} from "@/components/ui/ListToolbar";
import { MenuHeader, MenuSeparator, PickRow } from "@/components/ui/Menu";
import PageTitle from "@/components/ui/PageTitle";
import Popover from "@/components/ui/Popover";
import QuickAddInput from "@/components/ui/QuickAddInput";
import SearchField from "@/components/ui/SearchField";
import Segmented from "@/components/ui/Segmented";
import Tabs from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";

import { QUICK_ADD_PLACEHOLDER, TOAST_TEXT } from "@/content/ui";
import { getGoals } from "@/features/goals/api/goals";
import { getProjects } from "@/features/projects/api/projects";
import {
  getTaskLateDays,
  makeDueFallbackLookup,
  makeProjectStatusLookup,
} from "@/features/projects/detail/projectOverviewModel";
import {
  getProjectAddLockTip,
  getProjectEditLockTip,
  isProjectItemsLocked,
} from "@/features/projects/utils/projectUtils";
import { getTasks } from "@/features/tasks/api/tasks";
import TaskAddDrawer from "@/features/tasks/drawers/TaskAddDrawer";
import TaskDetailDrawer from "@/features/tasks/drawers/TaskDetailDrawer";
import { useTaskMutations } from "@/features/tasks/hooks/useTaskMutations";
import {
  TASK_PRIORITY_LABEL,
  TASK_PRIORITY_ORDER,
  TASK_STATUS_LABEL,
  TASK_STATUS_ORDER,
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

import type { Task, TaskPriority, TaskStatus } from "@/features/tasks/types/task";

type TaskView = "board" | "list" | "calendar";

const GROUP_LABEL: Record<TaskGroupBy, string> = { due: "마감일", project: "프로젝트" };

// 빠른 입력으로 만드는 태스크 id (옛 화면 CreateTaskButton과 같은 방식, 목업 저장)
const createTaskId = () => Date.now();

const shiftMonth = (month: string, step: number) => {
  const [year, index] = month.split("-").map(Number);
  const date = new Date(year, index - 1 + step, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

/**
 * 전체 태스크 (REBUILD 3-5 · 보드 10 ~ 10-f · T · M 10).
 * 웹: 제목 「태스크」 + 「오늘 할 일 N개 · 지연 N개」 → 도구 줄(보드 · 목록 · 캘린더 · 프로젝트 200 · 마감 지남만 · ─ ·
 * 묶기 · 필터) → 빠른 입력 → 목록(묶음 카드) / 보드 / 캘린더.
 * 태블릿 · 모바일: 도구 줄 없이 빠른 입력 + 목록 (보드 T · M 10).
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
  const favoriteIds = useFavoriteProjectIds();
  const toast = useToast();
  const queryClient = useQueryClient();
  const groupRef = useRef<HTMLButtonElement>(null);
  const filterRef = useRef<HTMLButtonElement>(null);
  const today = toDateKey(new Date());
  const [view, setView] = useState<TaskView>("list");
  const [projectFilter, setProjectFilter] = useState<number | "all">("all");
  const [projectQuery, setProjectQuery] = useState("");
  const [lateOnly, setLateOnly] = useState(false);
  const [groupBy, setGroupBy] = useState<TaskGroupBy>("due");
  const [statuses, setStatuses] = useState<TaskStatus[]>([]);
  const [priorities, setPriorities] = useState<TaskPriority[]>([]);
  const [panel, setPanel] = useState<"project" | "group" | "filter" | null>(null);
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

  const lateCount = tasks.filter(
    (task) =>
      getTaskLateDays(task, today, statusOfProject(task.projectId), dueFallback.task(task)) != null,
  ).length;
  const todayCount = tasks.filter(
    (task) => task.status !== "DONE" && task.dueDate === today,
  ).length;
  const visible = tasks
    .filter((task) => projectFilter === "all" || task.projectId === projectFilter)
    .filter(
      (task) =>
        !lateOnly ||
        getTaskLateDays(task, today, statusOfProject(task.projectId), dueFallback.task(task)) !=
          null,
    )
    .filter((task) => statuses.length === 0 || statuses.includes(task.status))
    .filter((task) => priorities.length === 0 || priorities.includes(task.priority));
  const currentProject = projects.find((project) => project.id === projectFilter);
  const openTask = allTasks.find((task) => task.id === openTaskId) ?? null;
  // 필터 = 조건(프로젝트 · 상태 · 우선순위 · 마감 지남만). 막대 아래 칩 줄과 [필터 n]이 같은 목록을 쓴다 (보드 10t2)
  const applied: AppliedFilter[] = [
    ...(currentProject
      ? [
          {
            key: "project",
            label: `프로젝트: ${currentProject.name}`,
            name: `프로젝트 ${currentProject.name}`,
            onRemove: () => setProjectFilter("all"),
          },
        ]
      : []),
    ...statuses.map((status) => ({
      key: `status-${status}`,
      label: `상태: ${TASK_STATUS_LABEL[status]}`,
      name: `상태 ${TASK_STATUS_LABEL[status]}`,
      onRemove: () => setStatuses(statuses.filter((item) => item !== status)),
    })),
    ...priorities.map((priority) => ({
      key: `priority-${priority}`,
      label: `우선순위: ${TASK_PRIORITY_LABEL[priority]}`,
      name: `우선순위 ${TASK_PRIORITY_LABEL[priority]}`,
      onRemove: () => setPriorities(priorities.filter((item) => item !== priority)),
    })),
    ...(lateOnly
      ? [
          {
            key: "late",
            label: "마감 지남만",
            name: "마감 지남만",
            onRemove: () => setLateOnly(false),
          },
        ]
      : []),
  ];
  const isFiltered = applied.length > 0;
  const resetFilters = () => {
    setProjectFilter("all");
    setStatuses([]);
    setPriorities([]);
    setLateOnly(false);
  };
  // 태스크가 0개면 거를 것이 없다: 도구 줄을 못 누르게 하고 조건 · 보기는 기본값으로 (첫 태스크가 가려지지 않게)
  const isEmpty = !isLoading && allTasks.length === 0;
  if (isEmpty && (isFiltered || view !== "list" || groupBy !== "due" || panel != null)) {
    setProjectFilter("all");
    setLateOnly(false);
    setStatuses([]);
    setPriorities([]);
    setView("list");
    setGroupBy("due");
    setPanel(null);
  }
  // 프로젝트가 하나도 없으면 태스크를 만들 곳이 없다
  const hasNoProjects =
    !isLoading && !isProjectsLoading && projects.length === 0 && allTasks.length === 0;
  const refresh = () => queryClient.invalidateQueries({ queryKey: projectQueryKeys.all });

  usePageMeta("태스크", `오늘 할 일 ${todayCount}개`);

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

  // 프로토타입 data-quick: 이름만 받아 할 일 · 마감 오늘로 만든다 (프로젝트는 고른 것, 없으면 없음)
  const quickAdd = (title: string) => {
    const task: Task = {
      id: createTaskId(),
      projectId: projectFilter === "all" ? 0 : projectFilter,
      title,
      description: "",
      status: "TODO",
      priority: "MEDIUM",
      dueDate: today,
      createdBy: 0,
      order: allTasks.length,
    };
    void createTaskMutation
      .mutateAsync(task)
      .then(() => {
        void refresh();
        toast(TOAST_TEXT.saved);
      })
      .catch((error: unknown) =>
        toast(error instanceof Error && error.message ? error.message : TOAST_TEXT.saveFailed),
      );
  };

  const toggle = <T,>(list: T[], value: T) =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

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
            <Plus size={16} aria-hidden />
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
            <Plus size={18} aria-hidden />
          </Button>
        </HeaderActions>

        <PageTitle
          className="max-lg:hidden"
          summary={
            <>
              오늘 할 일 {todayCount}개
              {lateCount > 0 ? (
                <>
                  {" · "}
                  <span className="text-[var(--bad)]">마감 지남 {lateCount}개</span>
                </>
              ) : null}
            </>
          }
        >
          태스크
        </PageTitle>

        <Tabs
          label="태스크 범위"
          value={isEmpty ? "all" : scope}
          items={SCOPE_TABS}
          disabled={isEmpty}
          className="max-lg:-mx-4 max-lg:px-4"
        />

        {/* 웹 도구 줄 (보드 10). 1024 ~ 1279 목록 보기는 한 줄로, 프로젝트 칸이 줄어든다 (보드 10r) */}
        <div
          className={cn(
            "flex flex-wrap items-center gap-2 max-lg:hidden",
            view === "list" && "lg:max-xl:flex-nowrap",
          )}
        >
          <Segmented
            label="보기"
            value={view}
            onChange={setView}
            disabled={isEmpty}
            items={[
              {
                value: "board",
                label: (
                  <>
                    <LayoutGrid size={16} aria-hidden />
                    보드
                  </>
                ),
              },
              {
                value: "list",
                label: (
                  <>
                    <List size={16} aria-hidden />
                    목록
                  </>
                ),
              },
              {
                value: "calendar",
                label: (
                  <>
                    <Calendar size={16} aria-hidden />
                    캘린더
                  </>
                ),
              },
            ]}
          />
          {view === "calendar" ? (
            <div className="ml-2 flex items-center gap-2">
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
                <ChevronLeft size={16} aria-hidden />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                aria-label="다음 달"
                onClick={() => setMonth(shiftMonth(month, 1))}
              >
                <ChevronRight size={16} aria-hidden />
              </Button>
              <Button size="xs" onClick={() => setMonth(today.slice(0, 7))}>
                오늘
              </Button>
            </div>
          ) : null}
          <span className="flex-1" />
          {/* [필터 n](프로젝트 · 상태 · 우선순위 · 마감 지남만) · [보기](묶기 · 목록 보기만) (보드 10 · 10c · 10e) */}
          <FilterButton
            ref={filterRef}
            count={applied.length}
            isOpen={panel === "filter" || panel === "project"}
            disabled={isEmpty}
            onClick={() => setPanel(panel === "filter" ? null : "filter")}
          />
          {view === "list" ? (
            <ViewButton
              ref={groupRef}
              isOpen={panel === "group"}
              disabled={isEmpty}
              onClick={() => setPanel(panel === "group" ? null : "group")}
            />
          ) : null}
        </div>
        <AppliedFilters items={applied} onReset={resetFilters} className="max-lg:hidden" />

        {/* 빠른 입력: 웹은 목록 보기에서만, 태블릿 · 모바일은 늘 (보드 10 · T · M 10) */}
        <Card
          data-tour="quick-add"
          className={cn(
            "flex items-center py-2 pr-2 pl-3.5 lg:pl-4",
            view !== "list" && "lg:hidden",
          )}
        >
          <QuickAddInput
            variant="row"
            size="sm"
            placeholder={QUICK_ADD_PLACEHOLDER.task}
            ariaLabel="태스크 빠르게 추가"
            onSubmit={quickAdd}
            // 프로젝트로 거른 채 빠른 입력하면 그 프로젝트에 넣는다 → 지연 · 보류면 막는다 (CHANGES-1130 B)
            lockedTip={getProjectAddLockTip(currentProject)}
          />
        </Card>

        {hasNoProjects ? (
          <EmptyState
            icon={<ListChecks size={24} />}
            title="먼저 프로젝트를 추가해 주세요"
            text="태스크는 프로젝트 안에 만들어요."
            actions={
              <Button href={getNewProjectPath()} variant="primary">
                <Plus size={16} aria-hidden />
                프로젝트 추가
              </Button>
            }
          />
        ) : (
          /* 태블릿 · 모바일은 늘 목록 (보드 T · M 10) */
          <div className={cn(view !== "list" && "lg:hidden")}>
            <TaskListView
              tasks={visible}
              goals={goals}
              today={today}
              projects={projects}
              showProject
              groupBy={groupBy}
              isFiltered={isFiltered}
              {...handlers}
            />
          </div>
        )}
        {hasNoProjects ? null : view === "board" ? (
          <div className="max-lg:hidden">
            <TaskBoardView tasks={visible} goals={goals} today={today} {...handlers} />
          </div>
        ) : null}
        {!hasNoProjects && view === "calendar" ? (
          <div className="max-lg:hidden">
            <TaskCalendarView
              tasks={visible}
              goals={goals}
              today={today}
              month={month}
              {...handlers}
            />
          </div>
        ) : null}

        <Popover
          isOpen={panel === "project"}
          onClose={() => setPanel(null)}
          anchorRef={filterRef}
          title="프로젝트"
          width={300}
          align="end"
          role="listbox"
        >
          <div className="p-1">
            <SearchField
              value={projectQuery}
              onChange={setProjectQuery}
              placeholder="프로젝트 검색"
              ariaLabel="프로젝트 검색"
            />
          </div>
          <div className="flex max-h-80 flex-col overflow-y-auto [&>*]:shrink-0">
            <PickRow
              selected={projectFilter === "all"}
              onSelect={() => {
                setProjectFilter("all");
                setPanel("filter");
              }}
            >
              전체
            </PickRow>
            {projects
              .filter((project) => project.name.includes(projectQuery.trim()))
              .map((project) => (
                <PickRow
                  key={project.id}
                  selected={projectFilter === project.id}
                  onSelect={() => {
                    setProjectFilter(project.id);
                    setPanel("filter");
                  }}
                  leading={
                    <span
                      aria-hidden
                      className="size-2.5 rounded-full"
                      style={{ background: projectColorVar(project.color) }}
                    />
                  }
                >
                  {project.name}
                </PickRow>
              ))}
          </div>
        </Popover>

        <Popover
          isOpen={panel === "group"}
          onClose={() => setPanel(null)}
          anchorRef={groupRef}
          title="보기"
          width={200}
          align="end"
          role="listbox"
        >
          <MenuHeader>묶기</MenuHeader>
          {(["due", "project"] as TaskGroupBy[]).map((key) => (
            <PickRow
              key={key}
              selected={groupBy === key}
              onSelect={() => {
                setGroupBy(key);
                setPanel(null);
              }}
            >
              {GROUP_LABEL[key]}
            </PickRow>
          ))}
        </Popover>

        <Popover
          isOpen={panel === "filter"}
          onClose={() => setPanel(null)}
          anchorRef={filterRef}
          title="필터"
          width={280}
          align="end"
        >
          <MenuHeader>프로젝트</MenuHeader>
          {/* 누르면 프로젝트 고르기(300 · 검색)로, 고르면 이 팝오버로 돌아온다 (보드 10c → 10d) */}
          <button
            type="button"
            onClick={() => setPanel("project")}
            className="kit-focus flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] px-2 text-left text-sm transition-colors duration-120 hover:bg-[var(--s3)] max-md:min-h-13"
          >
            <span className="min-w-0 flex-1 truncate">
              {currentProject?.name ?? "전체 프로젝트"}
            </span>
            <ChevronRight size={16} aria-hidden className="shrink-0 text-[var(--t3)]" />
          </button>
          <MenuSeparator />
          <MenuHeader>상태</MenuHeader>
          {TASK_STATUS_ORDER.map((status) => (
            <FilterRow
              key={status}
              label={TASK_STATUS_LABEL[status]}
              count={tasks.filter((task) => task.status === status).length}
              checked={statuses.includes(status)}
              onToggle={() => setStatuses(toggle(statuses, status))}
            />
          ))}
          <MenuSeparator />
          <MenuHeader>우선순위</MenuHeader>
          {TASK_PRIORITY_ORDER.map((priority) => (
            <FilterRow
              key={priority}
              label={TASK_PRIORITY_LABEL[priority]}
              count={tasks.filter((task) => task.priority === priority).length}
              checked={priorities.includes(priority)}
              onToggle={() => setPriorities(toggle(priorities, priority))}
            />
          ))}
          <MenuSeparator />
          <FilterSwitchRow
            label="마감 지남만"
            count={
              tasks.filter(
                (task) =>
                  getTaskLateDays(
                    task,
                    today,
                    statusOfProject(task.projectId),
                    dueFallback.task(task),
                  ) != null,
              ).length
            }
            checked={lateOnly}
            onChange={setLateOnly}
          />
          <MenuSeparator />
          <FilterFooter resultCount={visible.length} onReset={resetFilters} />
        </Popover>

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
          onToggleDone={handlers.onToggleDone}
          onDelete={handlers.onDelete}
        />
      </div>
    </div>
  );
}

function FilterRow({
  label,
  count,
  checked,
  onToggle,
}: {
  label: string;
  count: number;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2 text-sm transition-colors duration-120 hover:bg-[var(--s3)] max-md:min-h-13">
      <Checkbox checked={checked} onChange={onToggle} label={label} />
      <span className="flex-1">{label}</span>
      <span className="text-xs text-[var(--t3)] tabular-nums">{count}</span>
    </label>
  );
}
