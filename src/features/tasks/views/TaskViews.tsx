"use client";

import { useState, type DragEvent } from "react";

import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Checkbox from "@/components/ui/Checkbox";
import EmptyState from "@/components/ui/EmptyState";
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  ListChecks,
  Plus,
  Search,
  Trash2,
  X,
} from "@/components/ui/icon";
import { MenuItem, MenuSeparator, MoreMenu } from "@/components/ui/Menu";
import { collapseClassName, useDelayedComplete } from "@/components/ui/useDelayedComplete";
import { useIsCompact } from "@/components/ui/useLayer";

import {
  formatMonthDot,
  getDueMarkTone,
  getTaskLateDays,
} from "@/features/projects/detail/projectOverviewModel";
import {
  TASK_BUCKETS,
  TASK_PRIORITY_DOT,
  TASK_PRIORITY_LABEL,
  TASK_STATUS_LABEL,
  TASK_STATUS_ORDER,
  getTaskBucket,
} from "@/features/tasks/taskModel";

import { cn } from "@/lib/cn";
import { parseDateKey, toDateKey } from "@/lib/date";
import { projectColorVar } from "@/lib/projectPalette";

import type { Goal } from "@/features/goals/types/goal";
import type { Project, ProjectStatus } from "@/features/projects/types/project";
import type { Task, TaskStatus } from "@/features/tasks/types/task";

export type TaskViewHandlers = {
  onOpen: (task: Task) => void;
  onToggleDone: (task: Task) => void;
  onDelete: (task: Task) => void;
  onMove: (task: Task, status: TaskStatus) => void;
  onAdd: (preset: { status?: TaskStatus; dueDate?: string }) => void;
  /** 태스크가 연결된 프로젝트 상태 (없으면 null). 완료 프로젝트면 「n일 지남」 · 「마감 지남」 묶음에서 빼고, 계획 · 보류면 회색으로 (CHANGES-1130 G · CHANGES-1201 M-24) */
  projectStatusOf: (task: Task) => ProjectStatus | null;
  /** 마감이 빈 태스크의 「지남」 판단에 쓸 목표 · 프로젝트 마감 (CHANGES-1130 L) */
  dueFallbackOf?: (task: Task) => string;
  /**
   * 이 태스크를 고칠 수 없는지 (보류 · 완료 프로젝트, 상태표 ST-T-01). 막으면 체크 · 끌어 옮기기 · ⋯ 완료 · 삭제가 비활성.
   * `tip`은 툴팁 글(보류만)
   */
  editLockOf?: (task: Task) => { tip?: string } | null;
  /** 상세 드로어로 연 태스크. 그 카드 · 줄에 2px 진한 테두리 (CHANGES-1201 D) */
  selectedTaskId?: number | null;
  /** 새 태스크를 막는 까닭 (지연 · 보류 · 완료 프로젝트). 넘기면 추가 버튼이 모두 흐리게 막히고 이 글을 툴팁으로 (CHANGES-1130 B) */
  addLockTip?: string;
};

type TaskViewProps = TaskViewHandlers & {
  tasks: Task[];
  goals: Goal[];
  today: string;
};

/** 태스크 ⋯ 메뉴 (보드 05-d · 프로토타입 tmenu). 상세 보기 · 완료(완료 취소) · ─ · 삭제 */
export function TaskMenu({
  task,
  onOpen,
  onToggleDone,
  onDelete,
  editLockOf,
}: { task: Task } & Pick<TaskViewHandlers, "onOpen" | "onToggleDone" | "onDelete" | "editLockOf">) {
  const isLocked = Boolean(editLockOf?.(task));

  return (
    <MoreMenu label={`‘${task.title}’ 메뉴`} title="태스크" size="xs">
      {(close) => (
        <>
          <MenuItem
            icon={<ChevronRight />}
            onSelect={() => {
              close();
              onOpen(task);
            }}
          >
            상세 보기
          </MenuItem>
          <MenuItem
            icon={<Check />}
            disabled={isLocked}
            onSelect={() => {
              close();
              onToggleDone(task);
            }}
          >
            {task.status === "DONE" ? "완료 취소" : "완료"}
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            danger
            icon={<Trash2 />}
            disabled={isLocked}
            onSelect={() => {
              close();
              onDelete(task);
            }}
          >
            삭제
          </MenuItem>
        </>
      )}
    </MoreMenu>
  );
}

/** 열 색: 상태 파스텔 바탕 · 위 클립 진한 색 · 머리 글자색 · 머리 아래 선 25% (CHANGES-1201 H-3) */
const COLUMN_TONE: Record<TaskStatus, { box: string; clip: string; head: string }> = {
  TODO: {
    box: "bg-[var(--state-todo-bg)]",
    clip: "bg-[var(--state-todo)]",
    head: "text-[var(--state-todo-fg)] border-[color-mix(in_srgb,var(--state-todo)_25%,transparent)]",
  },
  IN_PROGRESS: {
    box: "bg-[var(--state-doing-bg)]",
    clip: "bg-[var(--state-doing)]",
    head: "text-[var(--state-doing-fg)] border-[color-mix(in_srgb,var(--state-doing)_25%,transparent)]",
  },
  DONE: {
    box: "bg-[var(--state-done-bg)]",
    clip: "bg-[var(--state-done)]",
    head: "text-[var(--state-done-fg)] border-[color-mix(in_srgb,var(--state-done)_25%,transparent)]",
  },
};

/** 열 머리 오른쪽 [＋] 28 · 고스트 · 머리 글자색. 잠기면 흐리게 + 까닭 툴팁 */
function HeadAddButton({
  label,
  lockedTip,
  onClick,
}: {
  label: string;
  lockedTip?: string;
  onClick: () => void;
}) {
  const button = (
    <button
      type="button"
      aria-label={label}
      aria-disabled={lockedTip ? true : undefined}
      onClick={lockedTip ? undefined : onClick}
      className={cn(
        "kit-focus inline-flex size-7 items-center justify-center rounded-[var(--radius-sm)] text-current",
        lockedTip
          ? "cursor-not-allowed opacity-45"
          : "cursor-pointer hover:bg-[color-mix(in_srgb,currentColor_10%,transparent)]",
      )}
    >
      <Plus size={16} aria-hidden />
    </button>
  );
  return lockedTip ? (
    <span data-tip={lockedTip} className="inline-flex">
      {button}
    </span>
  ) : (
    button
  );
}

/** 열 아래 「＋ 태스크 추가」: 가운데 · 높이 40 · 점선 테두리. 잠기면 흐리게 + 까닭 툴팁 */
function ColumnAddButton({ lockedTip, onClick }: { lockedTip?: string; onClick: () => void }) {
  const button = (
    <button
      type="button"
      aria-disabled={lockedTip ? true : undefined}
      onClick={lockedTip ? undefined : onClick}
      className={cn(
        "kit-focus inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-dashed border-[var(--line-dashed-add)] text-sm font-medium text-[var(--t2)] transition-colors",
        lockedTip
          ? "cursor-not-allowed opacity-40"
          : "cursor-pointer hover:bg-[var(--s3)] hover:text-[var(--text)]",
      )}
    >
      <Plus size={16} aria-hidden />
      태스크 추가
    </button>
  );
  return lockedTip ? (
    <span data-tip={lockedTip} className="flex">
      {button}
    </span>
  ) : (
    button
  );
}

const goalName = (goals: Goal[], task: Task) =>
  goals.find((goal) => goal.id === task.goalId)?.title;

/**
 * 칸반 보기 (보드 05 · CHANGES-1201 H-3 「종이 클립」). 할 일 · 진행 중 · 완료 3칸(사이 16).
 * 열: 상태 파스텔 바탕 · 모서리 16 · 안쪽 22 / 16 / 16 · 위 가운데 클립 72 × 12(반쯤 걸침) · 카드 사이 10.
 * 머리: 이름 16/24 600 + 개수 12 + [＋] 28, 아래 상태 색 25% 선. 완료 열은 [＋] · 「태스크 추가」 없음.
 * 카드: 테두리 없음 + 옅은 그림자 · 끌어서 다른 칸으로 옮긴다. 완료 칸은 2개만 보이고 「완료 N개 더 보기」.
 * 태블릿 · 모바일: 판을 세로로 쌓고 완료 판은 접힘이 기본 (CHANGES-1201 M-6 · 보드 PR-LT-05 · PR-LM-05).
 */
export function TaskBoardView({ tasks, goals, today, ...handlers }: TaskViewProps) {
  const isCompact = useIsCompact();
  const [showAllDone, setShowAllDone] = useState(false);
  const [isDoneOpen, setIsDoneOpen] = useState(false);
  const [dragOver, setDragOver] = useState<TaskStatus | null>(null);

  const drop = (event: DragEvent, status: TaskStatus) => {
    event.preventDefault();
    setDragOver(null);
    const task = tasks.find((item) => String(item.id) === event.dataTransfer.getData("text/plain"));

    if (task && task.status !== status && !handlers.editLockOf?.(task)) {
      handlers.onMove(task, status);
    }
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-3">
      {TASK_STATUS_ORDER.map((status) => {
        const all = tasks.filter((task) => task.status === status);
        const isFolded = isCompact && status === "DONE" && !isDoneOpen;
        const shown = isFolded
          ? []
          : status === "DONE" && !showAllDone && !isCompact
            ? all.slice(0, 2)
            : all;

        return (
          <section
            key={status}
            aria-label={TASK_STATUS_LABEL[status]}
            onDragOver={(event) => {
              event.preventDefault();
              setDragOver(status);
            }}
            onDragLeave={() => setDragOver(null)}
            onDrop={(event) => drop(event, status)}
            className={cn(
              "relative mt-2 flex flex-col gap-2.5 rounded-[var(--radius-lg)] px-4 pt-5.5 pb-4 shadow-[var(--shadow-col)]",
              !isFolded && "min-h-30",
              COLUMN_TONE[status].box,
              dragOver === status && "shadow-[inset_0_0_0_2px_var(--primary)]",
            )}
          >
            {/* 위 가운데 클립 (보드 PR-LW-05) */}
            <span
              aria-hidden
              className={cn(
                "absolute -top-1.5 left-1/2 h-3 w-18 -translate-x-1/2 rounded-[var(--radius-xs)]",
                COLUMN_TONE[status].clip,
              )}
            />
            {/* 머리 줄 높이 28은 [＋]가 없는 완료 열도 같게 (카드 시작선 맞춤) */}
            <div className={cn(!isFolded && "border-b pb-3", COLUMN_TONE[status].head)}>
              <div className="flex min-h-7 items-center gap-2">
                {isCompact && status === "DONE" ? (
                  <button
                    type="button"
                    aria-expanded={isDoneOpen}
                    onClick={() => setIsDoneOpen((value) => !value)}
                    className="kit-focus flex min-w-0 cursor-pointer items-center gap-2 rounded-[var(--radius-xs)]"
                  >
                    {isDoneOpen ? (
                      <ChevronDown size={16} aria-hidden className="opacity-70" />
                    ) : (
                      <ChevronRight size={16} aria-hidden className="opacity-70" />
                    )}
                    <h3 className="text-base leading-6 font-semibold">
                      {TASK_STATUS_LABEL[status]}
                    </h3>
                    {/* 개수는 숫자만 · 접힘은 › 화살표로만 (CHANGES-1201 M-10) */}
                    <span className="text-xs tabular-nums opacity-70">{all.length}</span>
                  </button>
                ) : (
                  <>
                    <h3 className="text-base leading-6 font-semibold">
                      {TASK_STATUS_LABEL[status]}
                    </h3>
                    <span className="text-xs tabular-nums opacity-70">{all.length}</span>
                  </>
                )}
                <span className="flex-1" />
                {status === "DONE" ? null : (
                  <HeadAddButton
                    label={`${TASK_STATUS_LABEL[status]}에 태스크 추가`}
                    lockedTip={handlers.addLockTip}
                    onClick={() => handlers.onAdd({ status })}
                  />
                )}
              </div>
            </div>
            {shown.map((task) => {
              const late = getTaskLateDays(
                task,
                today,
                handlers.projectStatusOf(task),
                handlers.dueFallbackOf?.(task),
              );
              const goal = goalName(goals, task);
              const isDone = task.status === "DONE";

              return (
                <Card
                  as="article"
                  elevated
                  selected={task.id === handlers.selectedTaskId}
                  key={task.id}
                  // 보류 · 완료 프로젝트의 태스크는 열을 옮길 수 없다 (상태표 ST-T-01)
                  draggable={!handlers.editLockOf?.(task)}
                  onDragStart={(event) => event.dataTransfer.setData("text/plain", String(task.id))}
                  className={cn(
                    "flex flex-col gap-2 rounded-[var(--radius-md)] px-4 py-3.5",
                    !handlers.editLockOf?.(task) && "cursor-grab",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => handlers.onOpen(task)}
                    aria-label={`‘${task.title}’ 열기`}
                    className="kit-focus absolute inset-0 cursor-pointer rounded-[inherit]"
                  />
                  <div className="flex items-start gap-2">
                    <span
                      className={cn(
                        "min-w-0 flex-1 text-sm [overflow-wrap:anywhere]",
                        isDone && "text-[var(--t3)] line-through",
                      )}
                    >
                      {task.title}
                    </span>
                    <span className="relative z-10">
                      <TaskMenu task={task} {...handlers} />
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--t3)]">
                    {goal ? (
                      <span className="inline-flex h-5 max-w-30 items-center truncate rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 text-[var(--t2)]">
                        {goal}
                      </span>
                    ) : null}
                    {late != null ? (
                      <Badge tone={lateBadgeTone(handlers.projectStatusOf(task))}>
                        {late}일 지남
                      </Badge>
                    ) : task.dueDate && !isDone ? (
                      <span>{formatMonthDot(task.dueDate)}</span>
                    ) : null}
                    <span className="flex-1" />
                    {!isDone ? (
                      <span className="inline-flex items-center gap-1">
                        <span
                          aria-hidden
                          className={cn("size-2 rounded-full", TASK_PRIORITY_DOT[task.priority])}
                        />
                        {TASK_PRIORITY_LABEL[task.priority]}
                      </span>
                    ) : null}
                  </div>
                </Card>
              );
            })}
            {status === "DONE" && all.length > 2 && !isCompact ? (
              // 더 보기 1종 = secondary sm (CHANGES-1201 M-12)
              <Button
                size="sm"
                className="self-center"
                onClick={() => setShowAllDone((open) => !open)}
              >
                {showAllDone ? "접기" : `완료 ${all.length - 2}개 더 보기`}
              </Button>
            ) : null}
            {/* 열 아래: 가운데 · 40 · 점선 · 모서리 (보드 PR-LW-05). 완료 열에는 없음 */}
            {status === "DONE" ? null : (
              <ColumnAddButton
                lockedTip={handlers.addLockTip}
                onClick={() => handlers.onAdd({ status })}
              />
            )}
          </section>
        );
      })}
    </div>
  );
}

/** 마감 글 (보드 10): 오늘 · 이번 주는 「11.25 (수)」 · 그 뒤는 「12.20」 · 없으면 「마감 없음」 */
function dueText(task: Task, today: string) {
  if (!task.dueDate) {
    return "마감 없음";
  }
  if (task.dueDate === today) {
    return "오늘";
  }
  // 「이번 주」인지만 본다 (지난 날짜는 프로젝트 상태와 상관없이 날짜만)
  const bucket = getTaskBucket(task, today, null);
  const date = parseDateKey(task.dueDate);
  return bucket === "week" && date
    ? `${formatMonthDot(task.dueDate)} (${WEEKDAYS[date.getDay()]})`
    : formatMonthDot(task.dueDate);
}

type ListProject = { id: number; name: string; color: Project["color"] };

/**
 * 태스크 목록 한 줄 (보드 10 · 05 · F-6). 전체 태스크 · 프로젝트 상세 태스크 탭, 웹 · 태블릿 · 모바일이 같은 줄을 쓴다.
 */
export function TaskRow({
  task,
  goals,
  today,
  project,
  showProject,
  ...handlers
}: {
  task: Task;
  goals: Goal[];
  today: string;
  project?: ListProject;
  showProject: boolean;
} & TaskViewHandlers) {
  const late = getTaskLateDays(
    task,
    today,
    handlers.projectStatusOf(task),
    handlers.dueFallbackOf?.(task),
  );
  const goal = goalName(goals, task);
  const isDone = task.status === "DONE";
  const editLock = handlers.editLockOf?.(task) ?? null;
  // 체크하면 1초 동안 체크 + 취소선을 보여 준 뒤 접히며 완료 (보드 S5)
  const { stage, start } = useDelayedComplete(() => handlers.onToggleDone(task));
  const looksDone = isDone || stage !== "idle";
  const projectDot = project ? (
    <span
      aria-hidden
      className="size-2 shrink-0 rounded-full"
      style={{ background: projectColorVar(project.color) }}
    />
  ) : null;

  return (
    <li className={collapseClassName(stage)}>
      <div className="min-h-0 overflow-hidden">
        <div
          data-list-row
          className={cn(
            "relative isolate flex min-h-12 items-center gap-3 border-t border-[var(--divider)] transition-colors duration-120 hover:bg-[var(--s2)] max-lg:min-h-14 lg:px-3",
            // 상세를 연 줄은 2px 진한 테두리 (CHANGES-1201 D)
            task.id === handlers.selectedTaskId &&
              "rounded-[var(--radius-sm)] shadow-[inset_0_0_0_2px_var(--primary)]",
          )}
        >
          <button
            type="button"
            data-list-open
            onClick={() => handlers.onOpen(task)}
            aria-label={`‘${task.title}’ 열기`}
            className="kit-focus absolute inset-0 cursor-pointer"
          />
          <span className="relative z-10 inline-flex">
            <Checkbox
              checked={looksDone}
              onChange={() => (isDone ? handlers.onToggleDone(task) : start())}
              label={`‘${task.title}’ 완료`}
              disabled={Boolean(editLock)}
              disabledTip={editLock?.tip}
            />
          </span>
          {/* 1024 ~ 1279: 이름 · 프로젝트 두 줄, 위아래 6 · 사이 2 (보드 10r, 줄 53) */}
          <span className="flex min-w-0 flex-1 flex-col lg:max-xl:gap-0.5 lg:max-xl:py-1.5">
            <span
              className={cn(
                "truncate text-sm transition-colors duration-150",
                looksDone && "text-[var(--t3)] line-through",
              )}
            >
              {task.title}
            </span>
            {/* 1279까지는 이름 아래 프로젝트 (보드 T · M 10 · 1024 보드 10r) */}
            {showProject && project ? (
              <span className="flex min-w-0 items-center gap-1.5 text-xs text-[var(--t3)] lg:text-[var(--t2)] xl:hidden">
                {projectDot}
                <span className="truncate">{project.name}</span>
              </span>
            ) : !showProject && goal ? (
              // 프로젝트 상세 태스크 탭(태블릿 · 모바일): 이름 아래 목표 (보드 T · M 05)
              <span className="truncate text-xs text-[var(--t3)] lg:hidden">{goal}</span>
            ) : null}
          </span>
          {showProject ? (
            <span className="flex w-55 min-w-0 items-center gap-1.5 text-xs text-[var(--t2)] max-xl:hidden">
              {project ? (
                <>
                  {projectDot}
                  <span className="truncate">{project.name}</span>
                </>
              ) : (
                "—"
              )}
            </span>
          ) : null}
          <span className="w-37.5 truncate text-xs text-[var(--t3)] max-xl:hidden">
            {goal ?? "—"}
          </span>
          <span className="flex lg:w-25">
            {late != null ? (
              <Badge tone={lateBadgeTone(handlers.projectStatusOf(task))}>{late}일 지남</Badge>
            ) : (
              <>
                <span className="text-xs text-[var(--t2)] max-lg:hidden">
                  {dueText(task, today)}
                </span>
                {/* 태블릿 · 모바일은 요일 없이 (보드 T · M 10) */}
                {task.dueDate && !isDone ? (
                  <span className="text-xs text-[var(--t2)] lg:hidden">
                    {task.dueDate === today ? "오늘" : formatMonthDot(task.dueDate)}
                  </span>
                ) : null}
              </>
            )}
          </span>
          <span className="flex w-15 items-center gap-1 text-xs max-lg:hidden">
            {isDone ? null : (
              <>
                <span
                  aria-hidden
                  className={cn("size-2 rounded-full", TASK_PRIORITY_DOT[task.priority])}
                />
                {TASK_PRIORITY_LABEL[task.priority]}
              </>
            )}
          </span>
          <span className="relative z-10">
            <TaskMenu task={task} {...handlers} />
          </span>
        </div>
      </div>
    </li>
  );
}

export type TaskGroupBy = "due" | "status" | "project" | "none";

/** 상태 묶음 판 색: 바탕 = 상태 파스텔 · 머리 글자 = 상태 글자색 · 클립 = 상태 진한 색 (보드 TL-W-E) */
const STATUS_PANEL: Record<TaskStatus, { box: string; head: string; clip: string }> = {
  TODO: {
    box: "bg-[var(--state-todo-bg)]",
    head: "text-[var(--state-todo-fg)]",
    clip: "var(--state-todo)",
  },
  IN_PROGRESS: {
    box: "bg-[var(--state-doing-bg)]",
    head: "text-[var(--state-doing-fg)]",
    clip: "var(--state-doing)",
  },
  DONE: {
    box: "bg-[var(--state-done-bg)]",
    head: "text-[var(--state-done-fg)]",
    clip: "var(--state-done)",
  },
};

const CHECK_STATE: Record<TaskStatus, "todo" | "doing" | "done"> = {
  TODO: "todo",
  IN_PROGRESS: "doing",
  DONE: "done",
};

/** 「N일 지남」 배지 색: 진행 중 · 지연 빨강 · 계획 · 보류 회색 (CHANGES-1201 M-24) */
const lateBadgeTone = (projectStatus: ProjectStatus | null) =>
  getDueMarkTone(projectStatus) === "muted" ? ("n" as const) : ("bad" as const);

/**
 * 마감 칸 (보드 10 · CHANGES-1201 L-1): 지남 = 빨강 600 + 시계 12 · 오늘 = 기본 글자 600 · 나머지 --t3.
 * 계획 · 보류 프로젝트의 지남은 회색 (M-24)
 */
function DueCell({
  task,
  today,
  late,
  isMuted = false,
}: {
  task: Task;
  today: string;
  late: number | null;
  isMuted?: boolean;
}) {
  if (task.status === "DONE") {
    return null;
  }
  if (late != null) {
    return (
      <>
        <span
          className={cn(
            "inline-flex items-center gap-1 text-xs font-semibold max-lg:hidden",
            isMuted ? "text-[var(--t3)]" : "text-[var(--bad)]",
          )}
        >
          <Clock size={12} aria-hidden />
          {late}일 지남
        </span>
        <span className="lg:hidden">
          <Badge tone={isMuted ? "n" : "bad"}>{late}일 지남</Badge>
        </span>
      </>
    );
  }
  if (task.dueDate === today) {
    return <span className="text-xs font-semibold">오늘</span>;
  }
  return (
    <>
      <span className="text-xs text-[var(--t3)] max-lg:hidden">{dueText(task, today)}</span>
      {task.dueDate ? (
        <span className="text-xs text-[var(--t3)] lg:hidden">{formatMonthDot(task.dueDate)}</span>
      ) : null}
    </>
  );
}

/**
 * 태스크 목록의 흰 줄 카드 (보드 PR-LW-10 · CHANGES-1201 L-1). 판 안에 줄 사이 8로 쌓는다.
 * 높이 52(태블릿 · 모바일 56 · 두 줄) · --surface · 그림자(다크는 1px 선) · 호버 --s2.
 * 칸: 상태 체크 상자 18 · 이름 · 프로젝트(점 + 이름) 196 · 목표 150 · 마감 96 · 우선순위 64 · ⋯(웹은 호버 때).
 */
function TaskCardRow({
  task,
  goals,
  today,
  project,
  showProject,
  ...handlers
}: {
  task: Task;
  goals: Goal[];
  today: string;
  project?: ListProject;
  showProject: boolean;
} & TaskViewHandlers) {
  const late = getTaskLateDays(
    task,
    today,
    handlers.projectStatusOf(task),
    handlers.dueFallbackOf?.(task),
  );
  const goal = goalName(goals, task);
  const isDone = task.status === "DONE";
  const editLock = handlers.editLockOf?.(task) ?? null;
  // 체크하면 1초 동안 완료 모양을 보여 준 뒤 접히며 완료 (보드 S5)
  const { stage, start } = useDelayedComplete(() => handlers.onToggleDone(task));
  const looksDone = isDone || stage !== "idle";
  const projectDot = project ? (
    <span
      aria-hidden
      className="size-2 shrink-0 rounded-full"
      style={{ background: projectColorVar(project.color) }}
    />
  ) : null;

  return (
    <li className={collapseClassName(stage)}>
      <div className="min-h-0 overflow-hidden p-px">
        <div
          data-list-row
          className={cn(
            "group/row relative isolate flex min-h-13 items-center gap-3 rounded-[var(--radius-sm)] bg-[var(--surface)] px-3 transition-colors duration-120 hover:bg-[var(--s2)] max-lg:min-h-14",
            // 상세를 연 줄은 2px 진한 테두리 (CHANGES-1201 D)
            task.id === handlers.selectedTaskId
              ? "shadow-[inset_0_0_0_2px_var(--primary)]"
              : "shadow-[var(--shadow-soft)]",
          )}
        >
          <button
            type="button"
            data-list-open
            onClick={() => handlers.onOpen(task)}
            aria-label={`‘${task.title}’ 열기`}
            className="kit-focus absolute inset-0 cursor-pointer rounded-[inherit]"
          />
          <span className="relative z-10 inline-flex">
            <Checkbox
              state={looksDone ? "done" : CHECK_STATE[task.status]}
              checked={looksDone}
              onChange={() => (isDone ? handlers.onToggleDone(task) : start())}
              label={`‘${task.title}’ 완료`}
              disabled={Boolean(editLock)}
              disabledTip={editLock?.tip}
            />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5 xl:gap-0">
            <span
              className={cn(
                "truncate text-sm transition-colors duration-150",
                looksDone && "text-[var(--t3)] line-through",
              )}
            >
              {task.title}
            </span>
            {/* 1279까지는 이름 아래 프로젝트 (보드 T · M 10 · 10r) */}
            {showProject && project ? (
              <span className="flex min-w-0 items-center gap-1.5 text-xs text-[var(--t3)] xl:hidden">
                {projectDot}
                <span className="truncate">{project.name}</span>
              </span>
            ) : null}
            {/* 프로젝트 태스크 탭(05l): 프로젝트 칸 대신 목표 (CHANGES-1201 M-6) */}
            {!showProject && goal ? (
              <span className="truncate text-xs text-[var(--t3)] xl:hidden">{goal}</span>
            ) : null}
          </span>
          {showProject ? (
            <span className="flex w-49 min-w-0 items-center gap-1.5 text-xs text-[var(--t2)] max-xl:hidden">
              {project ? (
                <>
                  {projectDot}
                  <span className="truncate">{project.name}</span>
                </>
              ) : (
                "—"
              )}
            </span>
          ) : null}
          <span className="w-37.5 truncate text-xs text-[var(--t2)] max-xl:hidden">
            {goal ?? "—"}
          </span>
          <span className="flex shrink-0 lg:w-24">
            <DueCell
              task={task}
              today={today}
              late={late}
              isMuted={getDueMarkTone(handlers.projectStatusOf(task)) === "muted"}
            />
          </span>
          <span className="flex w-16 items-center gap-1 text-xs max-lg:hidden">
            {isDone ? null : (
              <>
                <span
                  aria-hidden
                  className={cn("size-2 rounded-full", TASK_PRIORITY_DOT[task.priority])}
                />
                {TASK_PRIORITY_LABEL[task.priority]}
              </>
            )}
          </span>
          {/* ⋯는 웹에서 호버 · 초점 · 메뉴 열림 때만 (보드 10) */}
          <span className="relative z-10 transition-opacity duration-120 lg:opacity-0 lg:group-focus-within/row:opacity-100 lg:group-hover/row:opacity-100 lg:has-[[aria-expanded=true]]:opacity-100">
            <TaskMenu task={task} {...handlers} />
          </span>
        </div>
      </div>
    </li>
  );
}

type Panel = {
  key: string;
  label: string;
  items: Task[];
  /** 클립 색 (CSS 값) */
  clip: string;
  /** 판 바탕 · 머리 글자 (상태 묶기) */
  box?: string;
  head?: string;
  /** 머리 이름 빨강 (마감 지남) */
  bad?: boolean;
  /** 머리 ＋ 누르면 넘길 값. 없으면 ＋ 없음 */
  addPreset?: { status?: TaskStatus; dueDate?: string };
  /** 완료 판: 접힘이 기본 */
  isDone?: boolean;
};

/**
 * 목록 보기 (보드 PR-LW-10 · TL-W-D ~ L · CHANGES-1201 L-1). 묶음은 「판」, 줄은 「흰 카드」.
 *
 * 판: --panel · 모서리 16 · 안쪽 위 22 / 좌우 16 / 아래 16 · 판 사이 24 · 위 왼쪽 40에 클립 72 × 12(6 걸침).
 * 머리: 이름 16/24 · 개수(같은 색 70%) · 오른쪽 ＋ 28 (마감 지남 · 완료 없음).
 * 묶기: 마감(지남 · 오늘 · 이번 주 · 나중) · 상태(판 = 상태 파스텔) · 프로젝트(줄에서 프로젝트 칸 뺌) · 없음(판 하나 · 머리 없음).
 * 완료는 맨 아래 판 하나로 접힘이 기본. 빈 묶음은 판째 숨긴다. 결과가 없으면 판 안 흰 카드에 빈 상태.
 */
export function TaskListView({
  tasks,
  goals,
  today,
  projects = [],
  showProject = false,
  isFiltered,
  filterSummary,
  onResetFilters,
  groupBy = "due",
  hideDone = false,
  ...handlers
}: TaskViewProps & {
  /** 프로젝트 이름 · 색 (전체 태스크) */
  projects?: ListProject[];
  /** 프로젝트 칸을 보인다 (전체 태스크) */
  showProject?: boolean;
  groupBy?: TaskGroupBy;
  /** 완료 항목 숨기기 (보기 팝오버) */
  hideDone?: boolean;
  /** 필터가 걸려 있다. 결과가 없으면 「조건에 맞는 태스크가 없어요」 */
  isFiltered?: boolean;
  /** 결과 없음 설명에 쓰는 조건 글. 예: 「우선순위 높음 · 프로젝트 문서 정리」 */
  filterSummary?: string;
  /** 결과 없음 [✕ 필터 초기화] */
  onResetFilters?: () => void;
}) {
  const [isDoneOpen, setIsDoneOpen] = useState(false);
  const projectOf = (task: Task) => projects.find((project) => project.id === task.projectId);
  const shown = hideDone ? tasks.filter((task) => task.status !== "DONE") : tasks;
  const open = shown.filter((task) => task.status !== "DONE");
  const done = shown.filter((task) => task.status === "DONE");
  const gray = "var(--state-todo)";
  const donePanel: Panel = {
    key: "done",
    label: TASK_STATUS_LABEL.DONE,
    items: done,
    clip: gray,
    isDone: true,
  };

  const panels: Panel[] =
    groupBy === "status"
      ? TASK_STATUS_ORDER.map((status) => ({
          key: status,
          label: TASK_STATUS_LABEL[status],
          items: shown.filter((task) => task.status === status),
          clip: STATUS_PANEL[status].clip,
          box: STATUS_PANEL[status].box,
          head: STATUS_PANEL[status].head,
          addPreset: status === "DONE" ? undefined : { status },
          isDone: status === "DONE",
        }))
      : groupBy === "project"
        ? [
            ...[...new Set(open.map((task) => task.projectId))].map((projectId) => {
              const project = projects.find((item) => item.id === projectId);
              return {
                key: `p${projectId}`,
                label: project?.name ?? "프로젝트 없음",
                items: open.filter((task) => task.projectId === projectId),
                clip: project ? projectColorVar(project.color) : gray,
              };
            }),
            donePanel,
          ]
        : groupBy === "none"
          ? [{ key: "all", label: "", items: open, clip: gray }, donePanel]
          : [
              ...TASK_BUCKETS.filter((bucket) => bucket.key !== "done").map((bucket) => {
                const items = open.filter(
                  (task) =>
                    getTaskBucket(
                      task,
                      today,
                      handlers.projectStatusOf(task),
                      handlers.dueFallbackOf?.(task),
                    ) === bucket.key,
                );
                // 「마감 지남」 판은 진행 중 · 지연 프로젝트 태스크가 있을 때만 빨강, 계획 · 보류뿐이면 회색 (M-24)
                const isBad =
                  bucket.tone === "bad" &&
                  items.some((task) => getDueMarkTone(handlers.projectStatusOf(task)) === "bad");
                return {
                  key: bucket.key,
                  label: bucket.label,
                  bad: isBad,
                  clip: isBad ? "var(--bad)" : gray,
                  items,
                  // 머리 ＋는 오늘 · 이번 주 · 나중만 (F-4)
                  addPreset:
                    bucket.key === "late"
                      ? undefined
                      : { dueDate: bucket.key === "today" ? today : undefined },
                };
              }),
              donePanel,
            ];
  const visiblePanels = panels.filter((panel) => panel.items.length > 0);

  if (visiblePanels.length === 0) {
    return (
      <section className="relative mt-1.5 rounded-[var(--radius-lg)] bg-[var(--panel)] px-4 pt-5.5 pb-4">
        <span
          aria-hidden
          className="absolute -top-1.5 left-10 h-3 w-18 rounded-[var(--radius-xs)]"
          style={{ background: gray }}
        />
        {isFiltered ? (
          <EmptyState
            variant="card"
            icon={<Search size={32} />}
            title="조건에 맞는 태스크가 없어요"
            text={filterSummary ? `${filterSummary} 조건으로 찾았어요.` : undefined}
            actions={
              onResetFilters ? (
                <Button size="sm" onClick={onResetFilters}>
                  <X size={16} aria-hidden />
                  필터 초기화
                </Button>
              ) : undefined
            }
          />
        ) : (
          <EmptyState
            variant="card"
            icon={<ListChecks size={32} />}
            title="아직 태스크가 없어요"
            text="위 「태스크 추가」에서 태스크를 추가해 보세요."
          />
        )}
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {visiblePanels.map((panel) => {
        const isOpen = !panel.isDone || isDoneOpen;
        const showHead = groupBy !== "none" || panel.isDone;

        return (
          <section
            key={panel.key}
            aria-label={panel.label || "태스크"}
            className={cn(
              "relative mt-1.5 flex flex-col gap-3 rounded-[var(--radius-lg)] px-4 pt-5.5 pb-4",
              panel.box ?? "bg-[var(--panel)]",
            )}
          >
            <span
              aria-hidden
              className="absolute -top-1.5 left-10 h-3 w-18 rounded-[var(--radius-xs)]"
              style={{ background: panel.clip }}
            />
            {showHead ? (
              <div className={cn("flex min-h-7 items-center gap-2", panel.head)}>
                {panel.isDone ? (
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setIsDoneOpen((value) => !value)}
                    className="kit-focus flex min-w-0 cursor-pointer items-center gap-2 rounded-[var(--radius-xs)]"
                  >
                    {isOpen ? (
                      <ChevronDown size={16} aria-hidden className="opacity-70" />
                    ) : (
                      <ChevronRight size={16} aria-hidden className="opacity-70" />
                    )}
                    <h3 className="text-base leading-6 font-semibold">{panel.label}</h3>
                    {/* 개수는 숫자만 · 접힘은 › 화살표로만 (CHANGES-1201 M-10) */}
                    <span className="text-xs tabular-nums opacity-70">{panel.items.length}</span>
                  </button>
                ) : (
                  <>
                    <h3
                      className={cn(
                        "truncate text-base leading-6 font-semibold",
                        panel.bad && "text-[var(--bad)]",
                      )}
                    >
                      {panel.label}
                    </h3>
                    <span
                      className={cn(
                        "text-xs tabular-nums opacity-70",
                        panel.bad && "text-[var(--bad)]",
                      )}
                    >
                      {panel.items.length}
                    </span>
                  </>
                )}
                <span className="flex-1" />
                {panel.addPreset ? (
                  <HeadAddButton
                    label={`${panel.label}에 태스크 추가`}
                    lockedTip={handlers.addLockTip}
                    onClick={() => handlers.onAdd(panel.addPreset ?? {})}
                  />
                ) : null}
              </div>
            ) : null}
            {isOpen ? (
              <ul className="flex flex-col gap-2">
                {panel.items.map((task) => (
                  <TaskCardRow
                    key={task.id}
                    task={task}
                    goals={goals}
                    today={today}
                    project={projectOf(task)}
                    // 프로젝트로 묶으면 줄에서 프로젝트 칸을 뺀다 (머리에 있음)
                    showProject={showProject && groupBy !== "project"}
                    {...handlers}
                  />
                ))}
              </ul>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/**
 * 캘린더 보기 (보드 06 · 프로토타입 calendar). 7칸 · 칸 104(모바일 48), 마감인 태스크가 칸에 2개까지
 * (완료 초록 · 지연 빨강), 넘치면 「+N」. 날을 누르면 아래에 그날 목록 + 「이 날 추가」.
 *
 * @param month - 보여 줄 달 `YYYY-MM`
 */
export function TaskCalendarView({
  tasks,
  goals,
  today,
  month,
  ...handlers
}: TaskViewProps & { month: string }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [year, monthIndex] = month.split("-").map(Number);
  const first = new Date(year, monthIndex - 1, 1);
  const days = new Date(year, monthIndex, 0).getDate();
  const offset = first.getDay();
  const cells: (string | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: days }, (_, index) =>
      toDateKey(new Date(year, monthIndex - 1, index + 1)),
    ),
  ];
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  const dayTasks = (key: string) => tasks.filter((task) => task.dueDate === key);
  const hasMonth = tasks.some((task) => task.dueDate.startsWith(month));
  const selectedTasks = selected ? dayTasks(selected) : [];

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-7 overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)]">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="flex h-8 items-center px-2 text-xs text-[var(--t3)] max-md:justify-center"
          >
            {day}
          </div>
        ))}
        {cells.map((key, index) => {
          if (!key) {
            return (
              <div
                key={`blank-${index}`}
                className="min-h-26 border-t border-l border-[var(--border)] bg-[var(--s2)] max-md:min-h-12 [&:nth-child(7n+1)]:border-l-0"
              />
            );
          }

          const items = dayTasks(key);
          const date = parseDateKey(key);

          return (
            <button
              key={key}
              type="button"
              aria-pressed={selected === key}
              aria-label={`${date ? date.getMonth() + 1 : ""}월 ${date?.getDate()}일 · 태스크 ${items.length}개`}
              onClick={() => setSelected(selected === key ? null : key)}
              className={cn(
                "kit-focus flex min-h-26 min-w-0 cursor-pointer flex-col gap-1 border-t border-l border-[var(--border)] bg-[var(--surface)] p-1.5 text-left max-md:min-h-12 max-md:items-center [&:nth-child(7n+1)]:border-l-0",
                selected === key && "bg-[var(--s3)]",
              )}
            >
              <span className={cn("px-0.5 text-xs", key === today && "font-bold")}>
                {date?.getDate()}
              </span>
              {items.slice(0, 2).map((task) => {
                const isDone = task.status === "DONE";
                // 캘린더 칸: 진행 중 · 지연 프로젝트의 지남만 빨강, 계획 · 보류는 기본 회색 (M-24)
                const isLate =
                  getTaskLateDays(
                    task,
                    today,
                    handlers.projectStatusOf(task),
                    handlers.dueFallbackOf?.(task),
                  ) != null && getDueMarkTone(handlers.projectStatusOf(task)) === "bad";
                return (
                  <span
                    key={task.id}
                    className={cn(
                      "truncate rounded-[var(--radius-kbd)] px-1.5 text-xs max-md:hidden",
                      isDone
                        ? "bg-[var(--badge-ok-bg)] text-[var(--badge-ok-fg)] line-through"
                        : isLate
                          ? "bg-[var(--badge-bad-bg)] text-[var(--badge-bad-fg)]"
                          : "bg-[var(--badge-n-bg)] text-[var(--badge-n-fg)]",
                    )}
                  >
                    {task.title}
                  </span>
                );
              })}
              {items.length > 2 ? (
                <span className="px-0.5 text-xs text-[var(--t3)] max-md:hidden">
                  +{items.length - 2}
                </span>
              ) : null}
              {items.length > 0 ? (
                <span aria-hidden className="flex gap-0.5 md:hidden">
                  {items.slice(0, 3).map((task) => (
                    <i key={task.id} className="size-1 rounded-full bg-[var(--t3)]" />
                  ))}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {selected ? (
        <section className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
          <div className="flex h-9 items-center gap-2 px-3 text-sm font-semibold">
            {formatMonthDot(selected).replace(".", "월 ")}일
            <span className="text-xs font-normal text-[var(--t3)]">{selectedTasks.length}개</span>
            <span className="flex-1" />
            <Button variant="ghost" size="xs" onClick={() => handlers.onAdd({ dueDate: selected })}>
              <Plus size={14} aria-hidden />이 날 추가
            </Button>
          </div>
          {selectedTasks.length ? (
            <ul>
              {selectedTasks.map((task) => (
                <TaskRow
                  showProject={false}
                  key={task.id}
                  task={task}
                  goals={goals}
                  today={today}
                  {...handlers}
                />
              ))}
            </ul>
          ) : (
            <p className="flex min-h-12 items-center border-t border-[var(--divider)] px-3 text-xs text-[var(--t3)]">
              이 날은 태스크가 없어요
            </p>
          )}
        </section>
      ) : hasMonth ? null : (
        <EmptyState
          icon={<Calendar size={24} />}
          title="이 달에는 마감인 태스크가 없어요"
          text="다른 달로 옮기거나 날짜를 눌러 추가해 보세요."
        />
      )}
    </div>
  );
}
