"use client";

import { useId, useRef, useState } from "react";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { badgeDotClassName } from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import DateField from "@/components/ui/DateField";
import Drawer from "@/components/ui/Drawer";
import Field from "@/components/ui/Field";
import {
  ChevronDownIcon,
  CollapseIcon,
  DuplicateIcon,
  ExpandIcon,
  LockIcon,
  TrashIcon,
  WarningIcon,
} from "@/components/ui/icon";
import { MenuItem, MenuSeparator, MoreMenu, PickRow } from "@/components/ui/Menu";
import PeriodFields from "@/components/ui/PeriodFields";
import Popover from "@/components/ui/Popover";
import Segmented from "@/components/ui/Segmented";
import { TextArea } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";

import { BUTTON_LABEL, DISCARD_CONFIRM, duplicatedToast, TOAST_TEXT } from "@/content/ui";
import GoalPicker from "@/features/goals/pick/GoalPicker";
import { getProjects } from "@/features/projects/api/projects";
import {
  getTaskLateDays,
  makeDueFallbackLookup,
  makeProjectStatusLookup,
} from "@/features/projects/detail/projectOverviewModel";
import DueLinkCheck from "@/features/projects/pick/DueLinkCheck";
import {
  getProjectEditLockTip,
  isProjectItemsLocked,
} from "@/features/projects/utils/projectUtils";
import { useTaskMutations } from "@/features/tasks/hooks/useTaskMutations";
import {
  TASK_PRIORITY_DOT,
  TASK_PRIORITY_LABEL,
  TASK_PRIORITY_ORDER,
  TASK_STATUS_LABEL,
  TASK_STATUS_ORDER,
  TASK_STATUS_TONE,
} from "@/features/tasks/taskModel";

import { cn } from "@/lib/cn";
import { toDateKey } from "@/lib/date";
import { projectQueryKeys } from "@/lib/queryKeys";

import type { Goal } from "@/features/goals/types/goal";
import type { Task } from "@/features/tasks/types/task";

type Draft = Pick<
  Task,
  | "title"
  | "status"
  | "goalId"
  | "startedAt"
  | "dueDate"
  | "isDueLinked"
  | "priority"
  | "description"
>;

const toDraft = (task: Task): Draft => ({
  title: task.title,
  status: task.status,
  startedAt: task.startedAt,
  goalId: task.goalId,
  dueDate: task.dueDate,
  isDueLinked: task.isDueLinked,
  priority: task.priority,
  description: task.description,
});

// 새 태스크 id (목업 저장: 만든 시각을 id로)
const createTaskId = () => Date.now();

type TaskDetailDrawerProps = {
  task: Task | null;
  projectName: string;
  goals: Goal[];
  onClose: () => void;
  onDelete: (task: Task) => void;
};

/**
 * 태스크 상세 드로어 (보드 05-b · 05-b2 · CHANGES-1201 D). 머리: 위치 「태스크 · 프로젝트 · 목표」 + 큰 이름(눌러서 고침) ·
 * ⋯(복제 · 삭제) · ⤢ · ✕. 본문: 상태(색 점) → 목표 → 기간(시작일 = 진행 중으로 바꾼 날 · 마감일 · 「총 n일」, 「지남」은 마감 아래만)
 * → 우선순위 → 설명. 아래 [취소] [저장], 저장은 바꾼 것이 있을 때만.
 */
export default function TaskDetailDrawer({
  task,
  projectName,
  goals,
  onClose,
  onDelete,
}: TaskDetailDrawerProps) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const descriptionId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const priorityRef = useRef<HTMLButtonElement>(null);
  const [draft, setDraft] = useState<Draft | null>(task ? toDraft(task) : null);
  const [openedFor, setOpenedFor] = useState<number | null>(task?.id ?? null);
  const [isWide, setIsWide] = useState(false);
  const [isPriorityOpen, setIsPriorityOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const { updateTaskMutation, createTaskMutation } = useTaskMutations(task?.projectId ?? "all");

  if ((task?.id ?? null) !== openedFor) {
    setOpenedFor(task?.id ?? null);
    setDraft(task ? toDraft(task) : null);
    setIsWide(false);
  }

  const today = toDateKey(new Date());
  const { data: projects = [] } = useQuery({
    queryKey: projectQueryKeys.all,
    queryFn: getProjects,
  });
  const goalEnd = goals.find((goal) => goal.id === draft?.goalId)?.endDate || "";
  const projectEnd = projects.find((project) => project.id === task?.projectId)?.endDate || "";
  const dueLimit = goalEnd || projectEnd || undefined;
  // 마감일 연동: 목표를 고르면 목표 마감, 아니면 프로젝트 마감 (보드 10-a2 · 추가 드로어와 같음)
  const linkEnd = draft?.goalId != null ? goalEnd : projectEnd;
  const canLink = Boolean(task?.projectId) && Boolean(linkEnd);
  const isLinked = canLink && Boolean(draft?.isDueLinked);
  const isDirty = task && draft ? JSON.stringify(draft) !== JSON.stringify(toDraft(task)) : false;
  const late = draft
    ? getTaskLateDays(
        draft,
        today,
        makeProjectStatusLookup(projects)(task?.projectId),
        task ? makeDueFallbackLookup(projects, goals).task({ ...task, goalId: draft.goalId }) : "",
      )
    : null;
  // 보류 · 완료 프로젝트의 태스크는 보기만 (상태표 ST-T-03 · CHANGES-1130 B)
  const taskProject = projects.find((project) => project.id === task?.projectId);
  const isLocked = isProjectItemsLocked(taskProject);
  const lockTip = getProjectEditLockTip(taskProject);
  const update = (next: Partial<Draft>) =>
    setDraft((value) => (value ? { ...value, ...next } : value));
  const requestClose = () => (isDirty ? setIsConfirmOpen(true) : onClose());

  const save = async () => {
    if (!task || !draft || !isDirty) {
      return;
    }

    try {
      await updateTaskMutation.mutateAsync({
        ...task,
        ...draft,
        // 켜 두면 기준 마감을 따른다 · 꺼 두면 직접 고른 마감 (CHANGES-1130 L · 보드 10-a2)
        dueDate: isLinked ? linkEnd : draft.dueDate,
        isDueLinked: isLinked,
      });
      await queryClient.invalidateQueries({ queryKey: projectQueryKeys.all });
      toast(TOAST_TEXT.saved);
      onClose();
    } catch {
      toast(TOAST_TEXT.saveFailed, { retry: () => void save() });
    }
  };

  const duplicate = async () => {
    if (!task) {
      return;
    }
    try {
      const copy = {
        ...task,
        id: createTaskId(),
        title: `${task.title.slice(0, 20)} (사본)`,
        fromMemoId: undefined,
      };
      await createTaskMutation.mutateAsync(copy);
      await queryClient.invalidateQueries({ queryKey: projectQueryKeys.all });
      toast(duplicatedToast(copy.title));
    } catch (error) {
      toast(error instanceof Error && error.message ? error.message : TOAST_TEXT.saveFailed, {
        kind: "bad",
      });
    }
  };

  const goalName = goals.find((goal) => goal.id === task?.goalId)?.title;
  // 시작일은 진행 중으로 바꾼 날 (고칠 수 있음) · 시작 전이면 「시작 전」 (CHANGES-1201 D)
  const isNotStarted = draft?.status === "TODO" && !draft.startedAt;

  return (
    <>
      <Drawer
        isOpen={Boolean(task)}
        onClose={requestClose}
        title={draft?.title ?? task?.title ?? ""}
        onTitleChange={isLocked ? undefined : (title) => update({ title })}
        kicker={["태스크", projectName, goalName].filter(Boolean).join(" · ")}
        panelRef={panelRef}
        initialFocusRef={panelRef}
        wide={isWide}
        headerActions={
          task ? (
            <>
              <MoreMenu label="태스크 메뉴" title="태스크" size="sm">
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
                        onDelete(task);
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
          ) : null
        }
        footer={
          <>
            <Button onClick={requestClose}>{BUTTON_LABEL.cancel}</Button>
            <Button
              variant="primary"
              disabled={isLocked || !isDirty || updateTaskMutation.isPending}
              lockedTip={lockTip}
              onClick={() => void save()}
            >
              {BUTTON_LABEL.save}
            </Button>
          </>
        }
      >
        {draft ? (
          <fieldset disabled={isLocked} className="flex min-w-0 flex-col gap-5">
            {/* 보류 프로젝트: 맨 위 주황 줄 (보드 EX-W-04 · CHANGES-1130 J) */}
            {lockTip ? (
              <p
                role="status"
                className="flex items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--warn-bg)] px-3 py-2.5 text-sm text-[var(--warn)]"
              >
                <LockIcon size={16} aria-hidden className="shrink-0" />
                {lockTip}
              </p>
            ) : null}
            <Field label="상태">
              <span data-tip={lockTip} className="flex">
                <Segmented
                  label="태스크 상태"
                  fill
                  value={draft.status}
                  onChange={(status) => update({ status })}
                  items={TASK_STATUS_ORDER.map((status) => ({
                    value: status,
                    // 상태 칸 색 점 (CHANGES-1201 D · 보드 05-b)
                    label: (
                      <>
                        <span
                          aria-hidden
                          className={cn(
                            "mr-0.5 size-1.5 rounded-full",
                            badgeDotClassName[TASK_STATUS_TONE[status]],
                          )}
                        />
                        {TASK_STATUS_LABEL[status]}
                      </>
                    ),
                    disabled: isLocked,
                  }))}
                />
              </span>
            </Field>
            <Field label="목표">
              <GoalPicker
                goals={goals}
                value={draft.goalId ?? null}
                onChange={(goalId) => update({ goalId: goalId ?? undefined })}
              />
            </Field>
            <PeriodFields
              startValue={draft.startedAt ?? ""}
              endValue={isLinked ? linkEnd : draft.dueDate}
              start={
                <DateField
                  label="시작일"
                  value={draft.startedAt ?? ""}
                  placeholder={isNotStarted ? "시작 전" : undefined}
                  max={draft.dueDate || undefined}
                  onChange={(startedAt) => update({ startedAt: startedAt || undefined })}
                />
              }
              startHelp={isNotStarted ? "진행 중이 되면 자동으로" : "진행 중으로 바꾼 날 (자동)"}
              end={
                <DateField
                  label="마감일"
                  value={isLinked ? linkEnd : draft.dueDate}
                  // 태스크 마감 ≤ 목표 마감 ≤ 프로젝트 마감 (REBUILD 6 날짜 범위)
                  min={draft.startedAt || undefined}
                  max={dueLimit}
                  linked={isLinked}
                  onChange={(dueDate) => update({ dueDate })}
                />
              }
              // 「지남」은 마감 아래만 (CHANGES-1201 D)
              endHelp={
                late != null ? (
                  <span className="inline-flex items-center gap-1 text-[var(--bad)]">
                    <WarningIcon size={12} aria-hidden />
                    {late}일 지났어요
                  </span>
                ) : null
              }
            />
            {canLink ? (
              <DueLinkCheck
                target={draft.goalId != null ? "goal" : "project"}
                targetEnd={linkEnd}
                checked={Boolean(draft.isDueLinked)}
                onChange={(isDueLinked) => update({ isDueLinked })}
              />
            ) : null}
            <Field label="우선순위">
              <button
                ref={priorityRef}
                type="button"
                aria-haspopup="listbox"
                aria-expanded={isPriorityOpen}
                onClick={() => setIsPriorityOpen((open) => !open)}
                className="kit-focus flex h-10 w-full cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--input-line)] bg-[var(--surface)] px-3 text-left text-sm hover:border-[var(--input-line-h)] disabled:cursor-not-allowed disabled:bg-[var(--s2)] max-lg:h-12"
              >
                {/* 앞자리 16 슬롯: 우선순위는 색 점 (CHANGES-1201 M-9) */}
                <span aria-hidden className="flex size-4 shrink-0 items-center justify-center">
                  <span className={cn("size-2 rounded-full", TASK_PRIORITY_DOT[draft.priority])} />
                </span>
                <span className="flex-1">{TASK_PRIORITY_LABEL[draft.priority]}</span>
                <ChevronDownIcon size={16} aria-hidden className="shrink-0 text-[var(--t3)]" />
              </button>
              <Popover
                isOpen={isPriorityOpen}
                onClose={() => setIsPriorityOpen(false)}
                anchorRef={priorityRef}
                title="우선순위"
                width="anchor"
                role="listbox"
              >
                {TASK_PRIORITY_ORDER.map((priority) => (
                  <PickRow
                    key={priority}
                    selected={draft.priority === priority}
                    onSelect={() => {
                      update({ priority });
                      setIsPriorityOpen(false);
                    }}
                  >
                    {TASK_PRIORITY_LABEL[priority]}
                  </PickRow>
                ))}
              </Popover>
            </Field>
            <Field label="설명" htmlFor={descriptionId}>
              <TextArea
                id={descriptionId}
                value={draft.description}
                maxLength={500}
                placeholder="설명 입력"
                minSize="detail"
                onChange={(event) => update({ description: event.target.value })}
              />
            </Field>
          </fieldset>
        ) : null}
      </Drawer>
      <ConfirmDialog
        isOpen={isConfirmOpen}
        withinRef={panelRef}
        title={DISCARD_CONFIRM.title}
        text={DISCARD_CONFIRM.text}
        cancelLabel={BUTTON_LABEL.keepEditing}
        confirmLabel={BUTTON_LABEL.close}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={() => {
          setIsConfirmOpen(false);
          onClose();
        }}
      />
    </>
  );
}
