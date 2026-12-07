"use client";

import { useId, useRef, useState } from "react";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import Badge, { badgeDotClassName } from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Checkbox from "@/components/ui/Checkbox";
import { DeleteConfirmDialog, DiscardConfirmDialog } from "@/components/ui/ConfirmDialog";
import DateField from "@/components/ui/DateField";
import Drawer from "@/components/ui/Drawer";
import Field from "@/components/ui/Field";
import GoalMosaic from "@/components/ui/GoalMosaic";
import {
  CollapseIcon,
  DuplicateIcon,
  ExpandIcon,
  TrashIcon,
  WarningIcon,
} from "@/components/ui/icon";
import { MenuItem, MenuSeparator, MoreMenu } from "@/components/ui/Menu";
import PeriodFields from "@/components/ui/PeriodFields";
import QuickAddInput from "@/components/ui/QuickAddInput";
import Segmented from "@/components/ui/Segmented";
import TagPicker from "@/components/ui/TagPicker";
import { TextArea } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";

import {
  BUTTON_LABEL,
  duplicatedToast,
  GOAL_TAG_TEXT,
  QUICK_ADD_PLACEHOLDER,
  TOAST_TEXT,
} from "@/content/ui";
import { useGoalMutations } from "@/features/goals/hooks/useGoalMutations";
import {
  getGoalStats,
  GOAL_MOSAIC_TONE,
  goalMosaicCounts,
} from "@/features/goals/list/goalListModel";
import { getProjects } from "@/features/projects/api/projects";
import {
  GOAL_STATUS_BADGE,
  getTaskLateDays,
  makeDueFallbackLookup,
  makeProjectStatusLookup,
} from "@/features/projects/detail/projectOverviewModel";
import DueLinkCheck from "@/features/projects/pick/DueLinkCheck";
import ProjectPicker from "@/features/projects/pick/ProjectPicker";
import {
  getProjectAddLockTip,
  getProjectEditLockTip,
  isProjectItemsLocked,
} from "@/features/projects/utils/projectUtils";
import { useTaskMutations } from "@/features/tasks/hooks/useTaskMutations";

import { cn } from "@/lib/cn";
import { toDateKey } from "@/lib/date";
import { projectQueryKeys } from "@/lib/queryKeys";

import type { Goal, GoalStatus } from "@/features/goals/types/goal";
import type { Task } from "@/features/tasks/types/task";

type Draft = Pick<
  Goal,
  | "title"
  | "status"
  | "projectId"
  | "startDate"
  | "endDate"
  | "isDueLinked"
  | "tags"
  | "description"
>;

const toDraft = (goal: Goal): Draft => ({
  title: goal.title,
  status: goal.status,
  projectId: goal.projectId,
  startDate: goal.startDate,
  endDate: goal.endDate,
  isDueLinked: goal.isDueLinked,
  tags: [...goal.tags],
  description: goal.description,
});

// 새 태스크 id (목업 저장: 만든 시각을 id로)
const createTaskId = () => Date.now();

const STATUS_ITEMS: { value: GoalStatus; label: string }[] = [
  { value: "NOT_STARTED", label: "계획" },
  { value: "IN_PROGRESS", label: "진행 중" },
  { value: "COMPLETED", label: "완료" },
];

type GoalDetailDrawerProps = {
  goal: Goal | null;
  /** 그 목표의 프로젝트 태스크 (목표에 묶인 것만 골라 보인다) */
  tasks: Task[];
  onClose: () => void;
};

/**
 * 목표 상세 드로어 (보드 04-b · 프로토타입 goalDetail). 위 작은 글 「목표 · 프로젝트」 + 이름 20,
 * 머리에 ⋯ · 넓게 보기 · 닫기. 상태 3칸 + 지연 배지 → 진행률 → 프로젝트 · 기간 속성 줄 → 태그(2개까지) →
 * 설명 → 태스크 목록(체크하면 바로 완료) + 「+ 태스크 추가」. [저장]은 바꾼 것이 있을 때만 (자동 저장 없음).
 */
export default function GoalDetailDrawer({ goal, tasks, onClose }: GoalDetailDrawerProps) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const descriptionId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const [draft, setDraft] = useState<Draft | null>(goal ? toDraft(goal) : null);
  const [openedFor, setOpenedFor] = useState<number | null>(goal?.id ?? null);
  const [isWide, setIsWide] = useState(false);
  const [confirm, setConfirm] = useState<"discard" | "delete" | null>(null);
  const { updateGoalAsync, isUpdating, deleteGoalAsync, restoreGoalAsync, addGoalAsync } =
    useGoalMutations();
  const { updateTaskMutation, createTaskMutation } = useTaskMutations(goal?.projectId ?? "all");
  const { data: projects = [] } = useQuery({
    queryKey: projectQueryKeys.all,
    queryFn: getProjects,
  });

  if ((goal?.id ?? null) !== openedFor) {
    setOpenedFor(goal?.id ?? null);
    setDraft(goal ? toDraft(goal) : null);
    setIsWide(false);
  }

  const today = toDateKey(new Date());
  const current = goal && draft ? { ...goal, ...draft } : null;
  const project = projects.find((item) => item.id === draft?.projectId) ?? null;
  // 프로젝트 마감일 연동 (보드 09-b2 · 추가 드로어와 같음)
  const projectEnd = project?.endDate || "";
  const isLinked = Boolean(projectEnd) && Boolean(draft?.isDueLinked);
  const statusOfProject = makeProjectStatusLookup(projects);
  const dueFallback = makeDueFallbackLookup(projects, goal ? [goal] : []);
  // 보류 · 완료 프로젝트의 목표는 보기만 (상태표 ST-T-02 · CHANGES-1130 B). 저장된 연결 프로젝트를 본다
  const goalProject = projects.find((item) => item.id === goal?.projectId);
  const isLocked = isProjectItemsLocked(goalProject);
  const lockTip = getProjectEditLockTip(goalProject);
  const stats = current
    ? getGoalStats(
        current,
        tasks,
        today,
        statusOfProject(current.projectId),
        dueFallback.goal(current),
      )
    : null;
  const ownTasks = goal ? tasks.filter((task) => task.goalId === goal.id) : [];
  const isDirty = goal && draft ? JSON.stringify(draft) !== JSON.stringify(toDraft(goal)) : false;
  const update = (next: Partial<Draft>) =>
    setDraft((value) => (value ? { ...value, ...next } : value));
  const requestClose = () => (isDirty ? setConfirm("discard") : onClose());
  const refreshProjects = () => queryClient.invalidateQueries({ queryKey: projectQueryKeys.all });

  const save = async () => {
    if (!goal || !draft || !isDirty) {
      return;
    }

    try {
      await updateGoalAsync({
        ...goal,
        ...draft,
        // 켜 두면 프로젝트 마감을 따른다 · 꺼 두면 직접 고른 마감 (CHANGES-1130 L · 보드 09-b2)
        endDate: isLinked ? projectEnd : draft.endDate,
        isDueLinked: isLinked,
        teamId: project?.teamId ?? null,
      });
      await refreshProjects();
      toast(TOAST_TEXT.saved);
      onClose();
    } catch (error) {
      toast(error instanceof Error && error.message ? error.message : TOAST_TEXT.saveFailed, {
        retry: () => void save(),
      });
    }
  };

  const toggleTask = async (task: Task) => {
    await updateTaskMutation.mutateAsync({
      ...task,
      status: task.status === "DONE" ? "TODO" : "DONE",
    });
    await refreshProjects();
  };

  const addTask = async (title: string) => {
    if (!goal) {
      return;
    }

    try {
      await createTaskMutation.mutateAsync({
        id: createTaskId(),
        projectId: goal.projectId ?? 0,
        goalId: goal.id,
        title,
        description: "",
        status: "TODO",
        priority: "MEDIUM",
        dueDate: "",
        createdBy: 0,
        order: ownTasks.length,
      });
      await refreshProjects();
    } catch (error) {
      toast(error instanceof Error && error.message ? error.message : TOAST_TEXT.saveFailed);
    }
  };

  const duplicate = async () => {
    if (!goal) {
      return;
    }
    try {
      const copy = await addGoalAsync({
        ...goal,
        title: `${goal.title.slice(0, 20)} (사본)`,
        fromMemoId: undefined,
        teamId: project?.teamId ?? null,
      });
      toast(duplicatedToast(copy.title));
    } catch (error) {
      toast(error instanceof Error && error.message ? error.message : TOAST_TEXT.saveFailed, {
        kind: "bad",
      });
    }
  };

  // 시작일 = 첫 태스크 시작(자동 · 못 고침). 시작한 태스크가 있는데 기록이 없는 예전 데이터는 저장된 시작일 (CHANGES-1201 D)
  const taskStarts = ownTasks
    .map((task) => task.startedAt)
    .filter((value): value is string => Boolean(value))
    .sort();
  const autoStart =
    taskStarts[0] ??
    (ownTasks.some((task) => task.status !== "TODO") ? (draft?.startDate ?? "") : "");

  const remove = async () => {
    if (!goal) {
      return;
    }

    const removed = await deleteGoalAsync(goal.id);
    toast(TOAST_TEXT.deleted, { undo: () => void restoreGoalAsync(removed) });
    onClose();
  };

  return (
    <>
      <Drawer
        isOpen={Boolean(goal)}
        onClose={requestClose}
        title={draft?.title ?? goal?.title ?? ""}
        onTitleChange={isLocked ? undefined : (title) => update({ title })}
        kicker={`목표 · ${project?.name ?? "프로젝트 없음"}`}
        panelRef={panelRef}
        // 상세는 읽으러 여는 것이라 첫 칸에 초점을 주지 않는다
        initialFocusRef={panelRef}
        wide={isWide}
        headerActions={
          <>
            <MoreMenu label="목표 메뉴" title="목표" size="sm">
              {(close) => (
                <>
                  <MenuItem
                    icon={<DuplicateIcon />}
                    disabled={isLocked}
                    onSelect={() => {
                      close();
                      void duplicate();
                    }}
                  >
                    복제
                  </MenuItem>
                  <MenuSeparator />
                  <MenuItem
                    danger
                    icon={<TrashIcon />}
                    disabled={isLocked}
                    onSelect={() => {
                      close();
                      setConfirm("delete");
                    }}
                  >
                    {BUTTON_LABEL.delete}
                  </MenuItem>
                </>
              )}
            </MoreMenu>
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label={isWide ? "좁게 보기" : "넓게 보기"}
              aria-pressed={isWide}
              onClick={() => setIsWide((wide) => !wide)}
              className="max-md:hidden"
            >
              {isWide ? (
                <CollapseIcon size={18} aria-hidden />
              ) : (
                <ExpandIcon size={18} aria-hidden />
              )}
            </Button>
          </>
        }
        footer={
          <>
            <Button onClick={requestClose}>{BUTTON_LABEL.cancel}</Button>
            <Button
              variant="primary"
              disabled={isLocked || !isDirty || isUpdating}
              lockedTip={lockTip}
              onClick={() => void save()}
            >
              {BUTTON_LABEL.save}
            </Button>
          </>
        }
      >
        {current && draft && stats ? (
          <fieldset disabled={isLocked} className="flex min-w-0 flex-col gap-5">
            <Field label="상태" help="태스크 상태에 따라 자동으로 바뀌어요. 직접 고를 수도 있어요.">
              <span data-tip={lockTip} className="flex">
                <Segmented
                  label="목표 상태"
                  fill
                  value={draft.status}
                  onChange={(status) => update({ status })}
                  items={STATUS_ITEMS.map((item) => ({
                    value: item.value,
                    // 상태 칸 색 점 (CHANGES-1201 D · 보드 04-b)
                    label: (
                      <>
                        <span
                          aria-hidden
                          className={cn(
                            "mr-0.5 size-1.5 rounded-full",
                            badgeDotClassName[GOAL_STATUS_BADGE[item.value].tone],
                          )}
                        />
                        {item.label}
                      </>
                    ),
                    disabled: isLocked,
                  }))}
                />
              </span>
            </Field>

            <Field label="프로젝트">
              <ProjectPicker
                value={draft.projectId}
                onChange={(projectId) => update({ projectId, tags: [] })}
              />
            </Field>

            <PeriodFields
              startValue={autoStart}
              endValue={isLinked ? projectEnd : draft.endDate}
              start={
                <DateField
                  label="시작일"
                  value={autoStart}
                  placeholder="시작 전"
                  disabled
                  onChange={() => undefined}
                />
              }
              startHelp={autoStart ? "태스크를 처음 시작한 날 (자동)" : "태스크 시작 시 자동으로"}
              end={
                <DateField
                  label="마감일"
                  value={isLinked ? projectEnd : draft.endDate}
                  min={autoStart || undefined}
                  // 목표 마감은 프로젝트 마감을 넘지 않는다 (REBUILD 6 날짜 범위)
                  max={project?.endDate || undefined}
                  linked={isLinked}
                  onChange={(endDate) => update({ endDate })}
                />
              }
              // 「지남」은 마감 아래만 (CHANGES-1201 D)
              endHelp={
                stats.lateDays != null ? (
                  <span className="inline-flex items-center gap-1 text-[var(--bad)]">
                    <WarningIcon size={12} aria-hidden />
                    {stats.lateDays}일 지났어요
                  </span>
                ) : null
              }
            />
            {projectEnd ? (
              <DueLinkCheck
                target="project"
                targetEnd={projectEnd}
                checked={Boolean(draft.isDueLinked)}
                onChange={(isDueLinked) => update({ isDueLinked })}
                // 켰을 때 도움말은 태스크에만 정해져 있다 (추가 드로어와 같음)
                showLinkedHelp={false}
              />
            ) : null}

            <TagPicker
              // 프로젝트 태그에 없는 기존 태그도 보이게 한다 (빼려면 눌러야 하므로)
              options={[...new Set([...(project?.tags ?? []), ...draft.tags])]}
              value={draft.tags}
              onChange={(tags) => update({ tags })}
              emptyText={project ? GOAL_TAG_TEXT.noTags : GOAL_TAG_TEXT.noProject}
            />

            <Field label="설명" htmlFor={descriptionId}>
              <TextArea
                id={descriptionId}
                value={draft.description}
                maxLength={500}
                placeholder="설명 입력"
                minSize="sm"
                onChange={(event) => update({ description: event.target.value })}
              />
            </Field>

            <div className="flex flex-col gap-1">
              <strong className="flex items-center gap-2 text-sm">
                태스크
                <span className="text-xs font-normal text-[var(--t3)] tabular-nums">
                  {stats.done} / {stats.total} 완료 · {stats.percent}%
                </span>
              </strong>
              {stats.total ? (
                // 진행 막대 대신 태스크마다 칸 하나 (CHANGES-1201 H-2 · 보드 04-b)
                <GoalMosaic
                  variant="strip"
                  counts={goalMosaicCounts(stats)}
                  tone={GOAL_MOSAIC_TONE[current.status]}
                  className="py-1"
                />
              ) : null}
              <ul>
                {ownTasks.map((task) => {
                  const late = getTaskLateDays(
                    task,
                    today,
                    statusOfProject(task.projectId),
                    dueFallback.task(task),
                  );
                  const isDone = task.status === "DONE";

                  return (
                    <li
                      key={task.id}
                      className="flex min-h-10 items-center gap-2.5 border-t border-[var(--divider)] text-sm"
                    >
                      {/* 상태 상자 18 (CHANGES-1201 M-21 · 목록과 같음) */}
                      <Checkbox
                        state={isDone ? "done" : task.status === "IN_PROGRESS" ? "doing" : "todo"}
                        checked={isDone}
                        onChange={() => void toggleTask(task)}
                        label={`‘${task.title}’ 완료`}
                        disabled={isProjectItemsLocked(
                          projects.find((item) => item.id === task.projectId),
                        )}
                        disabledTip={getProjectEditLockTip(
                          projects.find((item) => item.id === task.projectId),
                        )}
                      />
                      <span
                        className={cn(
                          "min-w-0 flex-1 truncate",
                          isDone && "text-[var(--t3)] line-through",
                        )}
                      >
                        {task.title}
                      </span>
                      {late != null ? <Badge tone="bad">{late}일 지남</Badge> : null}
                    </li>
                  );
                })}
              </ul>
              <div className="border-t border-[var(--divider)]">
                <QuickAddInput
                  variant="row"
                  placeholder={QUICK_ADD_PLACEHOLDER.task}
                  ariaLabel="이 목표에 태스크 추가"
                  lockedTip={getProjectAddLockTip(
                    projects.find((item) => item.id === goal?.projectId),
                  )}
                  onSubmit={(title) => void addTask(title)}
                />
              </div>
            </div>
          </fieldset>
        ) : null}
      </Drawer>
      <DiscardConfirmDialog
        isOpen={confirm === "discard"}
        withinRef={panelRef}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          onClose();
        }}
      />
      <DeleteConfirmDialog
        target="목표"
        isOpen={confirm === "delete"}
        withinRef={panelRef}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          void remove();
        }}
      />
    </>
  );
}
