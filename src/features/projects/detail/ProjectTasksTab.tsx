"use client";

import { useRef, useState } from "react";

import { useQueryClient } from "@tanstack/react-query";

import Button from "@/components/ui/Button";
import { PickChip } from "@/components/ui/Chip";
import DateField from "@/components/ui/DateField";
import EmptyState from "@/components/ui/EmptyState";
import {
  FilterLayer,
  ToolLayer,
  ViewPanel,
  ViewSelectRow,
  ViewSwitchRow,
  type FilterCategory,
  type FilterDraft,
} from "@/components/ui/FilterPanel";
import FloatingAddButton from "@/components/ui/FloatingAddButton";
import {
  BackIcon,
  CalendarIcon,
  ForwardIcon,
  GoalIcon,
  PlusIcon,
  PriorityIcon,
  TaskIcon,
} from "@/components/ui/icon";
import {
  AppliedFilters,
  FilterButton,
  ViewButton,
  type AppliedFilter,
} from "@/components/ui/ListToolbar";
import { PickRow } from "@/components/ui/Menu";
import Popover from "@/components/ui/Popover";
import QuickAddSheet from "@/components/ui/QuickAddSheet";
import { useToast } from "@/components/ui/Toast";
import { useIsCompact } from "@/components/ui/useLayer";

import { TOAST_TEXT } from "@/content/ui";
import { makeDueFallbackLookup } from "@/features/projects/detail/projectOverviewModel";
import {
  getProjectAddLockTip,
  getProjectEditLockTip,
  isProjectItemsLocked,
} from "@/features/projects/utils/projectUtils";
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

import { projectQueryKeys } from "@/lib/queryKeys";

import type { Goal } from "@/features/goals/types/goal";
import type { Project } from "@/features/projects/types/project";
import type { Task, TaskPriority, TaskStatus } from "@/features/tasks/types/task";

type TaskView = "board" | "list" | "calendar";

type ProjectTasksTabProps = {
  project: Project;
  goals: Goal[];
  tasks: Task[];
  today: string;
};

const VIEW_OPTIONS: { value: TaskView; label: string }[] = [
  { value: "board", label: "보드" },
  { value: "list", label: "목록" },
  { value: "calendar", label: "캘린더" },
];

// 프로젝트 안이라 「프로젝트로 묶기」는 없다
const GROUP_OPTIONS: { value: TaskGroupBy; label: string }[] = [
  { value: "due", label: "마감" },
  { value: "status", label: "상태" },
  { value: "none", label: "없음" },
];

// 정렬은 보드에 보이는 기본값 하나만 — 나머지 항목은 정할 것 (CHANGES-1201 M-2)
const SORT_OPTIONS = [{ value: "due", label: "마감일 빠른 순" }];

const DUE_FILTERS = TASK_BUCKETS.filter((bucket) => bucket.key !== "done");

// 빠른 추가로 만드는 태스크 id (목업 저장)
const createTaskId = () => Date.now();

const shiftMonth = (month: string, step: number) => {
  const [year, index] = month.split("-").map(Number);
  const date = new Date(year, index - 1 + step, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

const byDue = (a: Task, b: Task) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999");

/**
 * 상세 태스크 탭 (보드 05 · 05-a ~ 05-d · 06 · CHANGES-1201 L · M).
 * 웹: (목록이면 빠른 추가 카드) → 도구 줄(왼쪽 비움 · 캘린더는 달 이동 / 오른쪽 [필터 n] [보기] [+ 추가]) → 칩 줄 → 보드 · 목록 · 캘린더.
 * 태블릿 · 모바일도 같은 도구 줄(아이콘 36 [필터] [보기] · [+ 추가]는 헤더) · 보기 방식은 「보기」 안 (M-6). 보드는 판을 세로로 쌓는다.
 */
export default function ProjectTasksTab({ project, goals, tasks, today }: ProjectTasksTabProps) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const isCompact = useIsCompact();
  const viewRef = useRef<HTMLButtonElement>(null);
  const filterRef = useRef<HTMLButtonElement>(null);
  const [view, setView] = useState<TaskView>("board");
  const [groupBy, setGroupBy] = useState<TaskGroupBy>("due");
  const [hideDone, setHideDone] = useState(false);
  const [goalIds, setGoalIds] = useState<string[]>([]);
  const [priorities, setPriorities] = useState<string[]>([]);
  const [dues, setDues] = useState<string[]>([]);
  const [panel, setPanel] = useState<"view" | "filter" | null>(null);
  const [month, setMonth] = useState((project.startDate || today).slice(0, 7));
  // 지연 · 보류 프로젝트에는 새 태스크를 막는다 (CHANGES-1130 B)
  const addLockTip = getProjectAddLockTip(project);
  const [addPreset, setAddPreset] = useState<{ status?: TaskStatus; dueDate?: string } | null>(
    null,
  );
  const [openTaskId, setOpenTaskId] = useState<number | null>(null);
  const { updateTaskMutation, deleteTaskMutation, restoreTaskMutation, createTaskMutation } =
    useTaskMutations(project.id);
  const dueFallback = makeDueFallbackLookup([project], goals);
  const bucketOf = (task: Task) =>
    getTaskBucket(task, today, project.status, dueFallback.task(task));

  // 필터 조건으로 거르기 — 지금 목록과 모바일 시트의 [결과 n개 보기](적용 전 값)가 같이 쓴다
  const pick = (filter: { goalIds: string[]; priorities: string[]; dues: string[] }) =>
    tasks
      .filter(
        (task) => filter.goalIds.length === 0 || filter.goalIds.includes(String(task.goalId ?? "")),
      )
      .filter((task) => filter.priorities.length === 0 || filter.priorities.includes(task.priority))
      .filter((task) => filter.dues.length === 0 || filter.dues.includes(bucketOf(task)));
  const countWith = (draft: FilterDraft) =>
    pick({
      goalIds: draft.goal ?? [],
      priorities: draft.priority ?? [],
      dues: draft.due ?? [],
    }).filter((task) => !hideDone || task.status !== "DONE").length;
  const visible = pick({ goalIds, priorities, dues }).sort(byDue);
  const shownTasks = hideDone ? visible.filter((task) => task.status !== "DONE") : visible;
  const openTask = tasks.find((task) => task.id === openTaskId) ?? null;

  // 필터 2단계 분류 (보드 PR-LW-05c): 목표 · 우선순위 · 마감 (태스크에는 태그가 없어 「태그」는 정할 것)
  const categories: FilterCategory[] = [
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
    setGoalIds([]);
    setPriorities([]);
    setDues([]);
  };
  const isViewDefault = view === "board" && groupBy === "due" && !hideDone;
  const resetView = () => {
    setView("board");
    setGroupBy("due");
    setHideDone(false);
  };
  // 이 프로젝트에 태스크가 0개면 거를 것이 없다: 도구 줄을 못 누르게 하고 조건 · 보기는 기본값으로 ([+ 추가]는 살아 있음)
  const isEmpty = tasks.length === 0;
  if (isEmpty && (isFiltered || !isViewDefault || panel)) {
    resetFilters();
    resetView();
    setPanel(null);
  }
  const refresh = () => queryClient.invalidateQueries({ queryKey: projectQueryKeys.all });

  const handlers: TaskViewHandlers = {
    selectedTaskId: openTaskId,
    projectStatusOf: () => project.status,
    dueFallbackOf: (task) => dueFallback.task(task),
    editLockOf: () =>
      isProjectItemsLocked(project) ? { tip: getProjectEditLockTip(project) } : null,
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
    addLockTip,
  };

  // 빠른 추가 카드 (CHANGES-1201 L-2): 이 프로젝트에 · 고른 마감일 · 우선순위 (안 고르면 마감 없음 · 보통)
  const quickAdd = (input: QuickTaskInput & { goalId?: number }) =>
    createTaskMutation
      .mutateAsync({
        id: createTaskId(),
        projectId: project.id,
        goalId: input.goalId,
        title: input.title,
        description: "",
        status: "TODO",
        priority: input.priority ?? "MEDIUM",
        dueDate: input.dueDate,
        createdBy: 0,
        order: tasks.length,
      })
      // 목록에 바로 보여 토스트는 띄우지 않는다 (Guide ⑤ 토스트 없음 · 실패만 알림)
      .then(() => void refresh())
      .catch((error: unknown) =>
        toast(error instanceof Error && error.message ? error.message : TOAST_TEXT.saveFailed),
      );

  // 모바일 떠 있는 [＋ 태스크 추가] → 빠른 추가 시트 · 칩 목표 · 마감일 · 우선순위 (Guide ①-2 · ③-2 · 보드 05-m)
  const [isQuickOpen, setIsQuickOpen] = useState(false);
  const [quickGoalId, setQuickGoalId] = useState<number | null>(null);
  const [quickDue, setQuickDue] = useState("");
  const [quickPriority, setQuickPriority] = useState<TaskPriority | null>(null);
  const [quickPanel, setQuickPanel] = useState<"goal" | "priority" | null>(null);
  const quickGoalRef = useRef<HTMLButtonElement>(null);
  const quickPriorityRef = useRef<HTMLButtonElement>(null);
  const quickGoal = goals.find((goal) => goal.id === quickGoalId);
  const closeQuick = () => {
    setIsQuickOpen(false);
    setQuickGoalId(null);
    setQuickDue("");
    setQuickPriority(null);
    setQuickPanel(null);
  };
  const quickChips = (
    <>
      <PickChip
        ref={quickGoalRef}
        label="목표"
        icon={<GoalIcon size={14} aria-hidden />}
        valueLabel={quickGoal?.title}
        isOpen={quickPanel === "goal"}
        onClick={() => setQuickPanel(quickPanel === "goal" ? null : "goal")}
        onClear={() => setQuickGoalId(null)}
      />
      <DateField variant="chip" label="마감일" value={quickDue} onChange={setQuickDue} />
      <PickChip
        ref={quickPriorityRef}
        label="우선순위"
        icon={<PriorityIcon size={14} aria-hidden />}
        valueLabel={quickPriority ? TASK_PRIORITY_LABEL[quickPriority] : undefined}
        isOpen={quickPanel === "priority"}
        onClick={() => setQuickPanel(quickPanel === "priority" ? null : "priority")}
        onClear={() => setQuickPriority(null)}
      />
      <Popover
        isOpen={quickPanel === "goal"}
        onClose={() => setQuickPanel(null)}
        anchorRef={quickGoalRef}
        title="목표"
        width={300}
        role="listbox"
      >
        <div className="flex max-h-80 flex-col overflow-y-auto [&>*]:shrink-0">
          {goals.map((goal) => (
            <PickRow
              key={goal.id}
              selected={goal.id === quickGoalId}
              onSelect={() => {
                setQuickGoalId(goal.id);
                setQuickPanel(null);
              }}
            >
              {goal.title}
            </PickRow>
          ))}
        </div>
      </Popover>
      <Popover
        isOpen={quickPanel === "priority"}
        onClose={() => setQuickPanel(null)}
        anchorRef={quickPriorityRef}
        title="우선순위"
        width={200}
        role="listbox"
      >
        {TASK_PRIORITY_ORDER.map((priority) => (
          <PickRow
            key={priority}
            selected={priority === quickPriority}
            onSelect={() => {
              setQuickPriority(priority);
              setQuickPanel(null);
            }}
          >
            {TASK_PRIORITY_LABEL[priority]}
          </PickRow>
        ))}
      </Popover>
    </>
  );

  const toolbar = (
    <div className="flex items-center gap-2">
      {view === "calendar" ? (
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
      <Button
        variant="primary"
        size="sm"
        className="max-lg:hidden"
        lockedTip={addLockTip}
        onClick={() => setAddPreset({})}
      >
        <PlusIcon size={16} aria-hidden />
        추가
      </Button>
    </div>
  );

  return (
    <>
      {/* 웹 · 태블릿 · 모바일 같은 규칙 (보드 05 · 05l · 06 · CHANGES-1201 M-6): 도구 줄 → 칩 줄 → 보드 · 목록 · 캘린더 */}
      <div className="flex flex-col gap-6 max-lg:gap-3">
        {view === "list" && !isCompact ? (
          <TaskQuickAdd fixedProject={project} lockedTip={addLockTip} onAdd={quickAdd} />
        ) : null}
        {toolbar}
        <AppliedFilters items={applied} onReset={resetFilters} />
        {isEmpty && isCompact ? (
          // 태블릿 · 모바일 태스크 0개: 빈 상태 + [태스크 추가] (웹은 보드 세 칸 0개 그대로 · Guide 14 · 보드 PR-LT/LM-050)
          <EmptyState
            icon={<TaskIcon size={48} />}
            title="아직 태스크가 없어요"
            actions={
              <Button variant="primary" lockedTip={addLockTip} onClick={() => setAddPreset({})}>
                <PlusIcon size={16} aria-hidden />
                태스크 추가
              </Button>
            }
          />
        ) : view === "board" ? (
          <TaskBoardView tasks={shownTasks} goals={goals} today={today} {...handlers} />
        ) : view === "list" ? (
          <TaskListView
            tasks={visible}
            goals={goals}
            today={today}
            groupBy={groupBy}
            hideDone={hideDone}
            isFiltered={isFiltered}
            filterSummary={applied.map((item) => item.name).join(" · ")}
            onResetFilters={resetFilters}
            {...handlers}
          />
        ) : (
          <TaskCalendarView
            tasks={shownTasks}
            goals={goals}
            today={today}
            month={month}
            {...handlers}
          />
        )}
      </div>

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
        resultCount={shownTasks.length}
        onReset={resetView}
        isResetDisabled={isViewDefault}
      >
        <ViewPanel onReset={resetView} isDefault={isViewDefault}>
          <ViewSelectRow label="보기 방식" value={view} onChange={setView} options={VIEW_OPTIONS} />
          {view === "list" ? (
            <ViewSelectRow
              label="묶기"
              value={groupBy}
              onChange={setGroupBy}
              options={GROUP_OPTIONS}
            />
          ) : null}
          <ViewSelectRow
            label="정렬"
            value="due"
            onChange={() => undefined}
            options={SORT_OPTIONS}
          />
          <ViewSwitchRow label="완료 항목 숨기기" checked={hideDone} onChange={setHideDone} />
        </ViewPanel>
      </ToolLayer>

      {/* 모바일: 목록 아래 여백 88 (떠 있는 버튼에 마지막 줄이 가리지 않게 · Layout ①) */}
      <span aria-hidden className="block h-22 md:hidden" />
      <FloatingAddButton
        label="태스크 추가"
        lockedTip={addLockTip}
        isHidden={isQuickOpen}
        onClick={() => setIsQuickOpen(true)}
      />
      <QuickAddSheet
        isOpen={isQuickOpen}
        onClose={closeQuick}
        target={project.name}
        placeholder="태스크 이름"
        chips={quickChips}
        onSubmit={(title) =>
          void quickAdd({
            title,
            projectId: project.id,
            goalId: quickGoalId ?? undefined,
            dueDate: quickDue,
            priority: quickPriority,
          })
        }
      />
      <TaskAddDrawer
        projectId={project.id}
        goals={goals}
        preset={addPreset}
        onClose={() => setAddPreset(null)}
        count={tasks.length}
      />
      <TaskDetailDrawer
        task={openTask}
        projectName={project.name}
        goals={goals}
        onClose={() => setOpenTaskId(null)}
        onDelete={handlers.onDelete}
      />
    </>
  );
}
