"use client";

import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import { badgeDotClassName } from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import ColorSwatches from "@/components/ui/ColorSwatches";
import ConfirmDialog, {
  DeleteConfirmDialog,
  DiscardConfirmDialog,
} from "@/components/ui/ConfirmDialog";
import DateField from "@/components/ui/DateField";
import Drawer from "@/components/ui/Drawer";
import Field from "@/components/ui/Field";
import {
  CollapseIcon,
  CrownFilledIcon,
  DuplicateIcon,
  ExpandIcon,
  TrashIcon,
  WarningIcon,
} from "@/components/ui/icon";
import { MenuItem, MenuSeparator, MoreMenu } from "@/components/ui/Menu";
import PeriodFields from "@/components/ui/PeriodFields";
import Segmented from "@/components/ui/Segmented";
import TagField from "@/components/ui/TagField";
import { TextArea } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";

import { BUTTON_LABEL, TOAST_TEXT } from "@/content/ui";
import { useGoalMutations } from "@/features/goals/hooks/useGoalMutations";
import { recordShiftedItems } from "@/features/projects/api/projects";
import {
  getShiftItems,
  mergeGoalShifts,
  ShiftNotice,
} from "@/features/projects/detail/projectShift";
import { useProjectMutations } from "@/features/projects/hooks/useProjectMutations";
import { PROJECT_STATUS_TONE } from "@/features/projects/list/ProjectCard";
import { useProjectActions } from "@/features/projects/list/useProjectActions";
import {
  canChangeProjectStatus,
  getProjectStatusLabel,
  getProjectStatusLockTip,
  isShownAsMain,
} from "@/features/projects/utils/projectUtils";
import { useTaskMutations } from "@/features/tasks/hooks/useTaskMutations";

import { cn } from "@/lib/cn";
import { getDayDelta, toDateKey } from "@/lib/date";
import { projectColorVar } from "@/lib/projectPalette";

import type { Goal } from "@/features/goals/types/goal";
import type { Project, ProjectListItem, ProjectStatus } from "@/features/projects/types/project";
import type { Task } from "@/features/tasks/types/task";

const NAME_MAX = 50;

type FormState = Pick<
  Project,
  "name" | "color" | "status" | "startDate" | "endDate" | "description" | "tags"
>;

const STATUS_ORDER: ProjectStatus[] = ["PLANNED", "IN_PROGRESS", "ON_HOLD", "DONE"];

const toForm = (project: Project): FormState => ({
  name: project.name,
  color: project.color,
  status: project.status,
  startDate: project.startDate,
  endDate: project.endDate,
  description: project.description,
  tags: [...project.tags],
});

type ProjectEditDrawerProps = {
  project: ProjectListItem;
  /** 기간을 줄일 때 같이 옮길 목표 · 태스크를 찾는다 (DOC1 날짜 범위) */
  goals: Goal[];
  tasks: Task[];
  isOpen: boolean;
  onClose: () => void;
  /** 삭제 확인 뒤 (상세에서 목록으로 옮긴다) */
  onDelete: () => void;
};

/**
 * 프로젝트 수정 드로어 (보드 03-a ~ 03-d · 프로토타입 projectForm · REBUILD 5-3).
 * 머리는 「프로젝트 수정」만(REBUILD 6) → 이름 *(넘치면 높이가 늘어남 · 50자) · 색상 · 상태(4칸 + 안내) · 시작일 | 마감일(지났으면 「N일 지났어요」) ·
 * 설명 · 태그. 머리 ⋯(복제 · 삭제) · ⤢ · ✕ (CHANGES-1201 D). [취소][저장], 바꾼 것이 없으면 [저장]은 못 누른다. ⌘/Ctrl+Enter로도 저장.
 * 바꾼 채로 닫으면 「저장하지 않고 닫을까요?」. 상태를 고르면 그 상태로 고정(`isStatusManual`).
 */
export default function ProjectEditDrawer({
  project,
  goals,
  tasks,
  isOpen,
  onClose,
  onDelete,
}: ProjectEditDrawerProps) {
  const toast = useToast();
  const descriptionId = useId();
  const colorLabelId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const [initial, setInitial] = useState<FormState>(() => toForm(project));
  const [form, setForm] = useState<FormState>(initial);
  const [statusTouched, setStatusTouched] = useState(false);
  const [isWide, setIsWide] = useState(false);
  const [confirm, setConfirm] = useState<"discard" | "delete" | "complete" | null>(null);
  const [openedFor, setOpenedFor] = useState(isOpen);
  const { updateProjectAsync, isUpdating } = useProjectMutations();
  const actions = useProjectActions();
  const { updateGoalAsync } = useGoalMutations();
  const { updateTaskMutation } = useTaskMutations(project.id);
  const today = toDateKey(new Date());
  const isDirty = JSON.stringify(form) !== JSON.stringify(initial);
  const [moveAlong, setMoveAlong] = useState(true);
  // 시작을 늦추거나 마감을 당기면 벗어나는 목표 · 태스크를 같이 옮겨야 저장할 수 있다 (DOC1 날짜 범위)
  const shiftRange = {
    start: form.startDate && form.startDate > initial.startDate ? form.startDate : "",
    end: form.endDate && initial.endDate && form.endDate < initial.endDate ? form.endDate : "",
  };
  const shiftItems =
    shiftRange.start || shiftRange.end ? getShiftItems(goals, tasks, shiftRange) : [];
  const shiftReason =
    shiftRange.start && shiftRange.end ? "both" : shiftRange.start ? "start" : "end";
  const isShiftBlocked = shiftItems.length > 0 && !moveAlong;

  // 열 때마다 지금 프로젝트 값으로 다시 채운다
  if (isOpen !== openedFor) {
    setOpenedFor(isOpen);
    if (isOpen) {
      const next = toForm(project);
      setInitial(next);
      setForm(next);
      setStatusTouched(false);
      setMoveAlong(true);
    }
  }

  // 메인 막힘 · 도움말 · 「메인 프로젝트」 줄은 진행 중(지연 포함)인 메인에만 (CHANGES-1201 M-25)
  const isMain = isShownAsMain(project);
  const update = (next: Partial<FormState>) => setForm((current) => ({ ...current, ...next }));
  const requestClose = () => (isDirty ? setConfirm("discard") : onClose());
  const lateDays =
    form.endDate && form.endDate < today && form.status !== "DONE"
      ? getDayDelta(form.endDate, today)
      : null;

  // 완료로 바꾸면 되돌릴 수 없어서 먼저 묻는다 (CHANGES-1130 D · 보드 ST-W-06)
  const remainingGoals = goals.filter((goal) => goal.status !== "COMPLETED").length;
  const remainingTasks = tasks.filter((task) => task.status !== "DONE").length;
  const completeText = [
    "완료하면 상태 · 내용 · 마감일을 다시 바꿀 수 없어요.",
    `남은 목표 ${remainingGoals} · 태스크 ${remainingTasks}은 완료 안 된 채로 기록돼요.`,
    project.isMain ? "메인 프로젝트에서도 해제돼요." : "",
  ]
    .filter(Boolean)
    .join(" ");

  const submit = async (event?: FormEvent, isCompleteConfirmed = false) => {
    event?.preventDefault();
    const name = form.name.trim();

    // 이름은 머리에서 고치고, 빈 이름은 넘어오지 않는다
    if (!name) {
      return;
    }

    if (!isDirty || isShiftBlocked) {
      return;
    }

    if (form.status === "DONE" && project.status !== "DONE" && !isCompleteConfirmed) {
      setConfirm("complete");
      return;
    }

    try {
      await updateProjectAsync({
        project: {
          ...project,
          ...form,
          name,
          description: form.description.trim(),
          isStatusManual: project.isStatusManual || statusTouched,
          completedAt:
            form.status === "DONE" ? (project.completedAt ?? today) : project.completedAt,
          // 메인 프로젝트를 완료하면 메인에서 해제 (CHANGES-1130 E)
          isMain: form.status === "DONE" ? false : project.isMain,
        },
      });
      if (shiftItems.length) {
        await recordShiftedItems(
          project.id,
          shiftItems.map((item) => ({
            target: item.kind,
            id: item.kind === "task" ? item.task.id : item.goal.id,
            field: item.field,
            name: item.name,
            from: item.from,
            to: item.to,
          })),
        );
        await Promise.all([
          ...mergeGoalShifts(shiftItems).map((goal) =>
            updateGoalAsync({ ...goal, teamId: project.teamId }),
          ),
          ...shiftItems.flatMap((item) =>
            item.kind === "task"
              ? [updateTaskMutation.mutateAsync({ ...item.task, dueDate: item.to })]
              : [],
          ),
        ]);
      }
      toast(TOAST_TEXT.saved);
      onClose();
    } catch {
      toast(TOAST_TEXT.saveFailed, { retry: () => void submit() });
    }
  };

  const wrap = (children: ReactNode) => (
    <form
      noValidate
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          void submit();
        }
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      {children}
    </form>
  );

  return (
    <>
      <Drawer
        isOpen={isOpen}
        onClose={requestClose}
        // 머리 위치 「프로젝트」 + 큰 이름(눌러서 고침) · 이름 칸 없음 (CHANGES-1201 D · 보드 03-a)
        title={form.name}
        onTitleChange={(name) => update({ name })}
        titleMaxLength={NAME_MAX}
        kicker="프로젝트"
        panelRef={panelRef}
        wide={isWide}
        // 머리 ⋯(복제 · 삭제) · ⤢ · ✕ (CHANGES-1201 D · 보드 03-a)
        headerActions={
          <>
            <MoreMenu label="프로젝트 메뉴" title="프로젝트" size="sm">
              {(close) => (
                <>
                  <MenuItem
                    icon={<DuplicateIcon />}
                    onSelect={() => {
                      close();
                      void actions.duplicate(project);
                    }}
                  >
                    복제
                  </MenuItem>
                  <MenuSeparator />
                  <MenuItem
                    danger
                    icon={<TrashIcon />}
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
        wrap={wrap}
        footer={
          <>
            <Button onClick={requestClose} disabled={isUpdating}>
              {BUTTON_LABEL.cancel}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isUpdating || !isDirty || !form.name.trim() || isShiftBlocked}
            >
              {BUTTON_LABEL.save}
            </Button>
          </>
        }
      >
        <Field label="색상" labelId={colorLabelId}>
          <ColorSwatches
            value={form.color}
            onChange={(color) => update({ color })}
            labelledBy={colorLabelId}
          />
        </Field>
        <Field
          label="상태"
          help={
            // 메인은 진행 중으로만 (CHANGES-1130 E · 보드 ST-W-08)
            isMain
              ? "메인 프로젝트는 진행 중으로만 둘 수 있어요. 계획 · 보류로 바꾸려면 먼저 메인을 해제해 주세요."
              : project.status === "ON_HOLD"
                ? // 보류는 계획으로 못 돌아간다 (보드 EX-W-05 · CHANGES-1130 J)
                  "한 번 시작한 프로젝트는 계획으로 되돌릴 수 없어요."
                : "태스크 진행 상황에 따라 자동으로 변경돼요. 직접 선택하면 그 상태로 유지돼요."
          }
        >
          <Segmented
            label="상태"
            fill
            value={form.status}
            onChange={(status) => {
              update({ status });
              setStatusTouched(true);
            }}
            items={STATUS_ORDER.map((status) => ({
              value: status,
              // 상태 바꾸기 표 (CHANGES-1130 H) + 메인은 계획 · 보류 ✕ (E)
              disabled:
                !canChangeProjectStatus(project.status, status, isMain) ||
                (isMain && status === "PLANNED"),
              // 막힌 칸은 마우스 · 초점에 까닭 툴팁 (CHANGES-1130 M)
              disabledTip: getProjectStatusLockTip(project.status, status, isMain),
              label: (
                <>
                  <span
                    aria-hidden
                    className={cn(
                      "mr-0.5 size-1.5 rounded-full",
                      badgeDotClassName[PROJECT_STATUS_TONE[status]],
                    )}
                  />
                  {getProjectStatusLabel(status)}
                </>
              ),
            }))}
          />
        </Field>
        {/* 메인일 때 상태 칸 아래 「메인 프로젝트」 줄 + [메인 해제] (보드 MM-W-01 · CHANGES-1130 K) */}
        {isMain ? (
          <Field label="메인 프로젝트">
            <div className="flex min-h-10 items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--border)] pr-1 pl-3 text-sm">
              <CrownFilledIcon
                size={16}
                aria-hidden
                className="shrink-0"
                style={{ color: projectColorVar(project.color) }}
              />
              <span className="min-w-0 flex-1">이 프로젝트가 메인이에요</span>
              <Button
                variant="secondary"
                size="xs"
                onClick={() => void actions.toggleMain(project)}
              >
                메인 해제
              </Button>
            </div>
          </Field>
        ) : null}
        <PeriodFields
          startValue={form.startDate}
          endValue={form.endDate}
          start={
            <DateField
              label="시작일"
              value={form.startDate}
              // 지난 날은 고를 수 없다. 이미 지난 시작일은 그대로 둘 수 있다 (REBUILD 5-3)
              min={initial.startDate && initial.startDate < today ? initial.startDate : today}
              onChange={(startDate) =>
                update({
                  startDate,
                  endDate:
                    form.endDate && startDate && form.endDate < startDate ? "" : form.endDate,
                })
              }
            />
          }
          end={
            <DateField
              label="마감일"
              value={form.endDate}
              min={form.startDate || undefined}
              onChange={(endDate) => update({ endDate })}
            />
          }
          endHelp={
            lateDays != null ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1",
                  // 빨강은 진행 중(지연)만, 계획 · 보류는 회색 (CHANGES-1130 J · docs/03 DelayBadge)
                  form.status === "IN_PROGRESS" ? "text-[var(--bad)]" : "text-[var(--t2)]",
                )}
              >
                <WarningIcon size={12} aria-hidden />
                {lateDays}일 지났어요
              </span>
            ) : null
          }
        />
        <ShiftNotice
          items={shiftItems}
          reason={shiftReason}
          checked={moveAlong}
          onChange={setMoveAlong}
        />
        <Field label="설명" htmlFor={descriptionId}>
          <TextArea
            id={descriptionId}
            value={form.description}
            maxLength={500}
            placeholder="설명 입력"
            onChange={(event) => update({ description: event.target.value })}
          />
        </Field>
        <TagField tags={form.tags} onChange={(tags) => update({ tags })} />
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
      <ConfirmDialog
        isOpen={confirm === "complete"}
        withinRef={panelRef}
        title="프로젝트를 완료할까요?"
        text={completeText}
        confirmLabel="완료하기"
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          void submit(undefined, true);
        }}
      />
      <DeleteConfirmDialog
        target="프로젝트"
        isOpen={confirm === "delete"}
        withinRef={panelRef}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          onDelete();
        }}
      />
    </>
  );
}
