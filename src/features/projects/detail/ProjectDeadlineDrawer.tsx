"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import { useQueryClient } from "@tanstack/react-query";

import Button from "@/components/ui/Button";
import { DiscardConfirmDialog } from "@/components/ui/ConfirmDialog";
import DateField from "@/components/ui/DateField";
import Drawer from "@/components/ui/Drawer";
import Field from "@/components/ui/Field";
import RadioDot from "@/components/ui/RadioDot";
import { TextArea } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";

import { BUTTON_LABEL, TOAST_TEXT } from "@/content/ui";
import { useGoalMutations } from "@/features/goals/hooks/useGoalMutations";
import { recordShiftedItems } from "@/features/projects/api/projects";
import {
  getPostponeItems,
  getShiftItems,
  mergeGoalShifts,
  ShiftNotice,
} from "@/features/projects/detail/projectShift";
import { useProjectMutations } from "@/features/projects/hooks/useProjectMutations";
import { useTaskMutations } from "@/features/tasks/hooks/useTaskMutations";

import { cn } from "@/lib/cn";
import { getDayDelta } from "@/lib/date";
import { getProjectDetailPath } from "@/lib/projectRoutes";
import { projectQueryKeys } from "@/lib/queryKeys";

import type { Goal } from "@/features/goals/types/goal";
import type { Project } from "@/features/projects/types/project";
import type { Task } from "@/features/tasks/types/task";

type ProjectDeadlineDrawerProps = {
  project: Project;
  goals: Goal[];
  tasks: Task[];
  isOpen: boolean;
  onClose: () => void;
};

/** 미룰 때 적용 범위 (보드 ST-W-03) */
type PostponeScope = "along" | "projectOnly";

/**
 * 마감일 변경 드로어 (보드 03-g · ST-W-03 · CHANGES-1130 C). 「마감일 변경」 + 아래 프로젝트 이름.
 * 지금 마감일(취소선) | 새 마감일 *(「+n일」) → 미루면 적용 범위(필수 · 기본 「목표 · 태스크도 함께 미루기」:
 * 완료 안 된 목표 · 태스크 마감을 같은 날수만큼 / 「프로젝트 마감일만 바꾸기」) · 당기면 새 마감보다 늦은 목표 · 태스크 목록 +
 * 「새 마감으로 같이 옮기기」(기본 켬 · 끄면 저장 불가) → 변경 사유 *(「기록 탭에 함께 남아요」).
 * 완료 항목은 옮기지 않는다. 새 마감일과 사유가 있어야 [변경]. 옮긴 날짜는 기록에 남는다. 지연은 계산이라 마감이 오늘 뒤면 진행 중으로 돌아온다.
 */
export default function ProjectDeadlineDrawer({
  project,
  goals,
  tasks,
  isOpen,
  onClose,
}: ProjectDeadlineDrawerProps) {
  const toast = useToast();
  const router = useRouter();
  const queryClient = useQueryClient();
  const reasonId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const [nextDate, setNextDate] = useState("");
  const [reason, setReason] = useState("");
  const [moveAlong, setMoveAlong] = useState(true);
  const [scope, setScope] = useState<PostponeScope>("along");
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [openedFor, setOpenedFor] = useState(isOpen);
  const { updateProjectAsync, isUpdating } = useProjectMutations();
  const { updateGoalAsync } = useGoalMutations();
  const { updateTaskMutation } = useTaskMutations(project.id);

  if (isOpen !== openedFor) {
    setOpenedFor(isOpen);
    if (isOpen) {
      setNextDate("");
      setReason("");
      setMoveAlong(true);
      setScope("along");
    }
  }

  const diff = nextDate && project.endDate ? getDayDelta(project.endDate, nextDate) : 0;
  const isPostpone = diff > 0;
  // 마감을 당기면 새 마감보다 늦은 목표 · 태스크를 같이 옮겨야 저장할 수 있다 (DOC1 날짜 범위)
  const shiftItems =
    nextDate && !isPostpone ? getShiftItems(goals, tasks, { start: "", end: nextDate }) : [];
  // 미루면 완료 안 된 목표 · 태스크를 같은 날수만큼 (「함께 미루기」 · 보드 ST-W-03)
  const postponeItems = isPostpone ? getPostponeItems(goals, tasks, diff) : [];
  const postponeGoals = new Set(
    postponeItems.flatMap((item) => (item.kind === "goal" ? [item.goal.id] : [])),
  ).size;
  const postponeTasks = postponeItems.filter((item) => item.kind === "task").length;
  const movedItems = isPostpone ? (scope === "along" ? postponeItems : []) : shiftItems;
  const isDirty = Boolean(nextDate || reason.trim());
  const canSave =
    Boolean(nextDate && reason.trim()) &&
    nextDate !== project.endDate &&
    (shiftItems.length === 0 || moveAlong);
  const requestClose = () => (isDirty ? setIsConfirmOpen(true) : onClose());

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();

    if (!canSave) {
      return;
    }

    try {
      await updateProjectAsync({
        project: { ...project, endDate: nextDate },
        deadlineChangeReason: reason.trim(),
      });
      if (movedItems.length) {
        await recordShiftedItems(
          project.id,
          movedItems.map((item) => ({
            target: item.kind,
            id: item.kind === "task" ? item.task.id : item.goal.id,
            field: item.field,
            name: item.name,
            from: item.from,
            to: item.to,
          })),
        );
        await Promise.all([
          ...mergeGoalShifts(movedItems).map((goal) =>
            updateGoalAsync({ ...goal, teamId: project.teamId }),
          ),
          ...movedItems.flatMap((item) =>
            item.kind === "task"
              ? [updateTaskMutation.mutateAsync({ ...item.task, dueDate: item.to })]
              : [],
          ),
        ]);
      }
      await queryClient.invalidateQueries({ queryKey: projectQueryKeys.all });
      toast(
        !isPostpone
          ? TOAST_TEXT.deadlineChanged
          : scope === "along"
            ? `마감일을 바꿨어요 · 목표 ${postponeGoals} · 태스크 ${postponeTasks}도 함께 미뤘어요`
            : "프로젝트 마감일만 바꿨어요",
        { history: () => router.push(`${getProjectDetailPath(project.id)}?tab=history`) },
      );
      onClose();
    } catch (error) {
      toast(error instanceof Error && error.message ? error.message : TOAST_TEXT.saveFailed, {
        retry: () => void submit(),
      });
    }
  };

  const wrap = (children: ReactNode) => (
    <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      {children}
    </form>
  );

  return (
    <>
      <Drawer
        isOpen={isOpen}
        onClose={requestClose}
        title="마감일 변경"
        subtitle={project.name}
        panelRef={panelRef}
        wrap={wrap}
        footer={
          <>
            <Button onClick={requestClose} disabled={isUpdating}>
              {BUTTON_LABEL.cancel}
            </Button>
            <Button type="submit" variant="primary" disabled={isUpdating || !canSave}>
              변경
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-2 items-start gap-4">
          <Field label="지금 마감일">
            {/* 바뀌는 날짜는 취소선 (보드 ST-W-03) */}
            <div className={cn(nextDate && nextDate !== project.endDate && "line-through")}>
              <DateField label="지금 마감일" value={project.endDate} onChange={() => {}} disabled />
            </div>
          </Field>
          <Field
            label="새 마감일"
            required
            help={diff > 0 ? `+${diff}일` : diff < 0 ? `${diff}일` : undefined}
          >
            <DateField
              label="새 마감일"
              value={nextDate}
              min={project.startDate || undefined}
              onChange={setNextDate}
            />
          </Field>
        </div>

        <ShiftNotice items={shiftItems} reason="end" checked={moveAlong} onChange={setMoveAlong} />
        {isPostpone ? (
          <Field label="적용 범위" required>
            <div role="radiogroup" aria-label="적용 범위" className="flex flex-col gap-2">
              {(
                [
                  {
                    value: "along",
                    title: "목표 · 태스크도 함께 미루기",
                    text: `완료 안 된 목표 ${postponeGoals} · 태스크 ${postponeTasks}의 마감을 같은 날수(+${diff}일)만큼 미뤄요`,
                  },
                  {
                    value: "projectOnly",
                    title: "프로젝트 마감일만 바꾸기",
                    text: "목표 · 태스크 마감은 그대로예요. 이미 지난 것은 「마감 지남」으로 남아요",
                  },
                ] as const
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={scope === option.value}
                  onClick={() => setScope(option.value)}
                  className={cn(
                    "kit-focus flex w-full cursor-pointer items-start gap-2.5 rounded-[var(--radius-md)] border p-3 text-left",
                    scope === option.value
                      ? "border-[var(--primary)] ring-1 ring-[var(--primary)]"
                      : "border-[var(--border)] hover:border-[var(--border-2)]",
                  )}
                >
                  <span className="flex h-5 items-center">
                    <RadioDot checked={scope === option.value} />
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-sm font-semibold">{option.title}</span>
                    <span className="text-xs text-[var(--t3)]">{option.text}</span>
                  </span>
                </button>
              ))}
            </div>
          </Field>
        ) : null}

        <Field label="변경 사유" htmlFor={reasonId} required help="기록 탭에 함께 남아요">
          <TextArea
            id={reasonId}
            value={reason}
            maxLength={200}
            placeholder="변경 사유 입력"
            minSize="md"
            onChange={(event) => setReason(event.target.value)}
          />
        </Field>
      </Drawer>
      <DiscardConfirmDialog
        isOpen={isConfirmOpen}
        withinRef={panelRef}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={() => {
          setIsConfirmOpen(false);
          onClose();
        }}
      />
    </>
  );
}
