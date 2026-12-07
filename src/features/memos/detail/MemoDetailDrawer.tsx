"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";

import { useQuery } from "@tanstack/react-query";

import { badgeDotClassName } from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Drawer from "@/components/ui/Drawer";
import Field from "@/components/ui/Field";
import {
  CollapseIcon,
  ExpandIcon,
  ForwardIcon,
  GoalIcon,
  PlusIcon,
  TaskIcon,
  TrashIcon,
} from "@/components/ui/icon";
import { MenuItem, MoreMenu } from "@/components/ui/Menu";
import { TextArea } from "@/components/ui/TextInput";

import { BUTTON_LABEL, DISCARD_CONFIRM } from "@/content/ui";
import { getGoals } from "@/features/goals/api/goals";
import { updateMemo } from "@/features/memos/api/memos";
import { memoHeading, useMemoActions } from "@/features/memos/list/useMemoActions";
import { GOAL_STATUS_BADGE } from "@/features/projects/detail/projectOverviewModel";
import { getTasks } from "@/features/tasks/api/tasks";
import { TASK_STATUS_LABEL, TASK_STATUS_TONE } from "@/features/tasks/taskModel";

import { cn } from "@/lib/cn";
import { goalQueryKeys, taskQueryKeys } from "@/lib/queryKeys";

import type { Memo } from "@/features/memos/types/memo";

type MemoDetailDrawerProps = {
  memo: Memo;
  isOpen: boolean;
  onClose: () => void;
  onChanged: () => Promise<unknown>;
  /** ⋯ 「삭제」 → 메모 삭제 확인창 (카드와 같은 창) */
  onRequestDelete: () => void;
};

/**
 * 메모 상세 (보드 PR-L?-11c · CHANGES-1201 B). 다른 상세 드로어와 같은 틀 — 머리 위치 「메모」 + 큰 제목(내용 첫 줄) ·
 * ⋯(삭제) · ⤢(웹) · ✕. 본문: 내용 칸 → 「이 메모로 추가한 것」(아이콘 · 이름 · 상태 점 · ›, 누르면 그 상세) →
 * [태스크 추가] [목표 추가] → 도움말. 아래 [취소] [저장], 저장은 고친 뒤에만.
 */
export default function MemoDetailDrawer({
  memo,
  isOpen,
  onClose,
  onChanged,
  onRequestDelete,
}: MemoDetailDrawerProps) {
  const router = useRouter();
  const contentId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const [draft, setDraft] = useState(memo.title);
  const [openedFor, setOpenedFor] = useState(isOpen);
  const [isWide, setIsWide] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { addLockTip, canAdd, addTask, addGoal } = useMemoActions(memo, onChanged);
  const { data: tasks = [] } = useQuery({
    queryKey: taskQueryKeys.list("all"),
    queryFn: () => getTasks("all"),
    enabled: isOpen,
  });
  const { data: goals = [] } = useQuery({
    queryKey: goalQueryKeys.list("all"),
    queryFn: () => getGoals("all"),
    enabled: isOpen,
  });

  if (isOpen !== openedFor) {
    setOpenedFor(isOpen);
    if (isOpen) {
      setDraft(memo.title);
      setIsConfirmOpen(false);
    }
  }

  const isDirty = draft.trim() !== memo.title;
  const requestClose = () => (isDirty ? setIsConfirmOpen(true) : onClose());
  // 예전 한 번 등록(registration)도 추가한 것으로 보인다
  const legacy = memo.registration;
  const taskIds = [
    ...(memo.addedTaskIds ?? []),
    ...(legacy?.kind === "task" ? [legacy.targetId] : []),
  ];
  const goalIds = [
    ...(memo.addedGoalIds ?? []),
    ...(legacy?.kind === "goal" ? [legacy.targetId] : []),
  ];
  const addedTasks = tasks.filter((task) => taskIds.includes(task.id));
  const addedGoals = goals.filter((goal) => goalIds.includes(goal.id));

  const save = async () => {
    const title = draft.trim();
    if (!title || !isDirty) {
      return;
    }
    setIsSaving(true);
    try {
      await updateMemo(memo.id, { title });
      await onChanged();
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const rowClassName =
    "kit-focus flex min-h-11 w-full cursor-pointer items-center gap-2.5 px-2 text-left text-sm hover:bg-[var(--s3)]";

  return (
    <>
      <Drawer
        isOpen={isOpen}
        onClose={requestClose}
        title={memoHeading({ title: draft })}
        // 큰 제목(눌러서 고침) = 내용 첫 줄 (CHANGES-1201 B)
        onTitleChange={(title) => setDraft([title, ...draft.split("\n").slice(1)].join("\n"))}
        kicker="메모"
        panelRef={panelRef}
        initialFocusRef={panelRef}
        wide={isWide}
        headerActions={
          <>
            <MoreMenu label="메모 메뉴" title="메모" size="sm">
              {(close) => (
                <MenuItem
                  danger
                  icon={<TrashIcon />}
                  onSelect={() => {
                    close();
                    onRequestDelete();
                  }}
                >
                  {BUTTON_LABEL.delete}
                </MenuItem>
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
              disabled={!isDirty || !draft.trim() || isSaving}
              onClick={() => void save()}
            >
              {BUTTON_LABEL.save}
            </Button>
          </>
        }
      >
        <Field label="내용" htmlFor={contentId}>
          <TextArea
            id={contentId}
            value={draft}
            minSize="detail"
            onChange={(event) => setDraft(event.target.value)}
          />
        </Field>
        {/* 내용 → 「이 메모로 추가한 것」 → 태스크 구역 → 목표 구역 → 안내 (CHANGES-1201 M-11 · 보드 PR-LW-11c) */}
        <section aria-labelledby={`${contentId}-added`} className="flex flex-col gap-5">
          <h3 id={`${contentId}-added`} className="-mb-2 text-sm font-semibold">
            이 메모로 추가한 것
          </h3>
          <div className="flex flex-col gap-1">
            <div className="flex min-h-8 items-center gap-1.5">
              <h4 className="text-sm font-semibold">태스크</h4>
              <span className="text-xs text-[var(--t3)] tabular-nums">{addedTasks.length}</span>
              <span className="flex-1" />
              <Button
                variant="ghost"
                size="sm"
                className="-mr-2"
                disabled={!canAdd}
                lockedTip={addLockTip}
                onClick={() => void addTask()}
              >
                <PlusIcon size={16} aria-hidden />
                태스크 추가
              </Button>
            </div>
            {addedTasks.length ? (
              <ul className="flex flex-col">
                {addedTasks.map((task) => (
                  <li key={`t${task.id}`} className="border-t border-[var(--border)]">
                    <button
                      type="button"
                      className={rowClassName}
                      onClick={() => router.push(`/tasks?task=${task.id}`)}
                    >
                      <TaskIcon size={16} aria-hidden className="shrink-0 text-[var(--t3)]" />
                      <span className="min-w-0 flex-1 truncate">{task.title}</span>
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-[var(--t3)]">
                        <span
                          aria-hidden
                          className={cn(
                            "size-1.5 rounded-full",
                            badgeDotClassName[TASK_STATUS_TONE[task.status]],
                          )}
                        />
                        {TASK_STATUS_LABEL[task.status]}
                      </span>
                      <ForwardIcon size={16} aria-hidden className="shrink-0 text-[var(--t3)]" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex min-h-11 items-center border-t border-[var(--border)] text-xs text-[var(--t3)]">
                아직 추가한 태스크가 없어요.
              </p>
            )}
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex min-h-8 items-center gap-1.5">
              <h4 className="text-sm font-semibold">목표</h4>
              <span className="text-xs text-[var(--t3)] tabular-nums">{addedGoals.length}</span>
              <span className="flex-1" />
              <Button
                variant="ghost"
                size="sm"
                className="-mr-2"
                disabled={!canAdd}
                lockedTip={addLockTip}
                onClick={() => void addGoal()}
              >
                <PlusIcon size={16} aria-hidden />
                목표 추가
              </Button>
            </div>
            {addedGoals.length ? (
              <ul className="flex flex-col">
                {addedGoals.map((goal) => (
                  <li key={`g${goal.id}`} className="border-t border-[var(--border)]">
                    <button
                      type="button"
                      className={rowClassName}
                      onClick={() => router.push(`/goals?goal=${goal.id}`)}
                    >
                      <GoalIcon size={16} aria-hidden className="shrink-0 text-[var(--t3)]" />
                      <span className="min-w-0 flex-1 truncate">{goal.title}</span>
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-[var(--t3)]">
                        <span
                          aria-hidden
                          className={cn(
                            "size-1.5 rounded-full",
                            badgeDotClassName[GOAL_STATUS_BADGE[goal.status].tone],
                          )}
                        />
                        {GOAL_STATUS_BADGE[goal.status].label}
                      </span>
                      <ForwardIcon size={16} aria-hidden className="shrink-0 text-[var(--t3)]" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex min-h-11 items-center border-t border-[var(--border)] text-xs text-[var(--t3)]">
                아직 추가한 목표가 없어요.
              </p>
            )}
          </div>
          <p className="text-xs text-[var(--t3)]">
            항목을 누르면 그 상세로 가요. 메모를 지워도 추가한 태스크 · 목표는 남아요.
          </p>
        </section>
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
