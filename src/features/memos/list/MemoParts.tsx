"use client";

import { useRef, useState } from "react";

import AddedLabel from "@/components/ui/AddedLabel";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { ForwardIcon, GoalIcon, TaskIcon, TrashIcon } from "@/components/ui/icon";
import { MenuItem, MenuSeparator, MoreMenu } from "@/components/ui/Menu";
import Pin from "@/components/ui/Pin";

import { BUTTON_LABEL, INLINE_SAVE_TEXT } from "@/content/ui";
import { updateMemo } from "@/features/memos/api/memos";
import MemoDetailDrawer from "@/features/memos/detail/MemoDetailDrawer";
import { useMemoActions } from "@/features/memos/list/useMemoActions";
import { formatMonthDot } from "@/features/projects/detail/projectOverviewModel";

import { cn } from "@/lib/cn";

import type { Memo } from "@/features/memos/types/memo";

/**
 * 메모 쓰는 카드 (보드 07 · 11 · T · M 07 · T · M 11 · CHANGES-1201 M-13). 쓰기 칸 + 오른쪽 아래 [저장], ⌘/Ctrl+Enter로도 저장.
 * wide = 웹(16 · 쓰기 칸 64 · [저장] sm) · compact = 태블릿 · 모바일(12 / 14 · 한 줄 · [저장] xs). 막히면 흐림 + 툴팁.
 *
 * @example
 * <MemoComposer size="wide" placeholder="메모 입력" onSave={save} />
 */
export function MemoComposer({
  onSave,
  placeholder,
  lockedTip,
  size = "compact",
}: {
  onSave: (title: string) => Promise<unknown>;
  placeholder: string;
  /** 메모를 더할 수 없는 까닭 (지연 · 보류 · 완료 프로젝트). 넘기면 쓰는 칸 · [저장]이 막힌다 */
  lockedTip?: string;
  /** wide는 웹에서만 · compact는 태블릿 · 모바일에서만 보인다 */
  size?: "wide" | "compact";
}) {
  const [text, setText] = useState("");
  const isWide = size === "wide";
  const save = () => {
    const title = text.trim();
    if (!title) {
      return;
    }
    void onSave(title).then(() => setText(""));
  };

  return (
    <Card
      field
      data-tip={lockedTip}
      aria-disabled={lockedTip ? true : undefined}
      className={cn(
        "flex flex-col",
        isWide ? "gap-3 p-4 max-lg:hidden" : "gap-2 px-3.5 py-3 lg:hidden",
        // 막힌 쓰기 카드는 흐림 .55 (CHANGES-1201 M-15 · 보드 07)
        lockedTip && "opacity-55",
      )}
    >
      <textarea
        data-quick-input="memo"
        value={text}
        rows={1}
        aria-label="메모 입력"
        placeholder={placeholder}
        disabled={Boolean(lockedTip)}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            save();
          }
        }}
        className={cn(
          "kit-input resize-none bg-transparent text-sm leading-5.5 outline-none placeholder:text-[var(--t3)] disabled:cursor-not-allowed",
          isWide ? "min-h-16" : "min-h-5.5",
        )}
      />
      <div className="flex justify-end">
        <Button
          variant="primary"
          size={isWide ? "sm" : "xs"}
          disabled={!text.trim()}
          lockedTip={lockedTip}
          onClick={save}
        >
          {BUTTON_LABEL.save}
        </Button>
      </div>
    </Card>
  );
}

/** 카드 날짜 (세 기기 같음): 「11.09 작성」 · 고쳤으면 「11.10 수정」 (CHANGES-1201 B). 옛 데이터에 updatedAt이 없으면 작성 */
const memoStamp = (memo: Memo) =>
  memo.updatedAt
    ? `${formatMonthDot(memo.updatedAt.slice(0, 10))} 수정`
    : `${formatMonthDot(memo.createdAt.slice(0, 10))} 작성`;

/**
 * 메모 카드 = 핀 메모 (보드 MU-W-P1 · PN-W-01 ① · 11 · 07 · CHANGES-1201 L-3).
 * 겉 카드(--surface · 그림자 · 안쪽 좌우 · 아래 8 · 웹 높이 280) → 위 흰 칸 40(가운데 압정 · 오른쪽 ⋮ xs) →
 * 메모지(--memo-bg · 안쪽 16 / 16 / 14 · 줄 사이 10): 내용(제목 없음 · 14/22 · 웹 7줄 · 태블릿 · 모바일 3줄) → 맨 아래 라벨 · 날짜.
 * 누르면 그 자리에서 고치고(메모지 테두리 2 --primary) 칸을 벗어나면 바로 저장 · 「저장됨」 (REBUILD 4-3 · M-3).
 * ⋮: 상세 보기 · ─ · 태스크 추가 · 목표 추가 · ─ · 삭제(확인창) (CHANGES-1201 A · 아이콘 16).
 */
export function MemoCard({ memo, onChanged }: { memo: Memo; onChanged: () => Promise<unknown> }) {
  const cardRef = useRef<HTMLElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [text, setText] = useState(memo.title);
  const [saveState, setSaveState] = useState<"idle" | "saved" | "failed">("idle");
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const { project, addLockTip, canAdd, addTask, addGoal, remove } = useMemoActions(memo, onChanged);
  // 완료 프로젝트의 메모는 고칠 수 없다 (상태표 ST-T-01). 추가가 막힌 프로젝트(지연 · 보류 · 완료 · 마감 지난 계획)는
  // 「태스크 추가」 · 「목표 추가」를 흐리게 + 까닭 툴팁 (CHANGES-1201 정할 것 4)
  // 보류 프로젝트의 메모도 잠근다 (CHANGES-1201 D)
  const isReadOnly = project?.status === "DONE" || project?.status === "ON_HOLD";
  // 추가한 개수: 새 목록 + 예전 한 번 등록(registration)
  const legacy = memo.registration;
  const addedTaskCount =
    (memo.addedTaskIds?.length ?? 0) +
    (legacy?.kind === "task" && !memo.addedTaskIds?.includes(legacy.targetId) ? 1 : 0);
  const addedGoalCount =
    (memo.addedGoalIds?.length ?? 0) +
    (legacy?.kind === "goal" && !memo.addedGoalIds?.includes(legacy.targetId) ? 1 : 0);

  const save = async () => {
    setIsEditing(false);
    const title = text.trim();

    if (!title || title === memo.title) {
      setText(memo.title);
      return;
    }

    try {
      await updateMemo(memo.id, { title });
      setSaveState("saved");
      await onChanged();
    } catch {
      setSaveState("failed");
    }
  };

  return (
    <Card
      as="li"
      ref={cardRef}
      elevated
      interactive
      // 웹 높이 280 고정 · 4열 (L-3) · 호버 그림자 한 단계 (K-1)
      className="flex min-w-0 flex-col px-2 pb-2 lg:h-70"
    >
      {isEditing || isReadOnly ? null : (
        <button
          type="button"
          onClick={() => setIsEditing(true)}
          aria-label="메모 고치기"
          className="kit-focus absolute inset-0 cursor-text rounded-[inherit]"
        />
      )}
      {/* 위 흰 칸 40: 가운데 압정 · 오른쪽 ⋮ */}
      <div className="relative h-10 shrink-0">
        <Pin className="absolute top-2 left-1/2 -translate-x-1/2" />
        <span className="absolute top-1.5 right-0.5 z-10">
          <MoreMenu label="메모 메뉴" title="메모" size="xs" orientation="vertical">
            {(close) => (
              <>
                <MenuItem
                  icon={<ForwardIcon />}
                  onSelect={() => {
                    close();
                    setIsDetailOpen(true);
                  }}
                >
                  상세 보기
                </MenuItem>
                <MenuSeparator />
                {/* 누르면 바로 추가 · 몇 번이든 (CHANGES-1201 A). 프로젝트 없는 메모는 프로젝트 없는 태스크 · 목표로 (K-3) */}
                <MenuItem
                  icon={<TaskIcon />}
                  disabled={!canAdd}
                  disabledTip={addLockTip}
                  onSelect={() => {
                    close();
                    void addTask();
                  }}
                >
                  태스크 추가
                </MenuItem>
                <MenuItem
                  icon={<GoalIcon />}
                  disabled={!canAdd}
                  disabledTip={addLockTip}
                  onSelect={() => {
                    close();
                    void addGoal();
                  }}
                >
                  목표 추가
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                  danger
                  icon={<TrashIcon />}
                  onSelect={() => {
                    close();
                    setIsDeleteOpen(true);
                  }}
                >
                  삭제
                </MenuItem>
              </>
            )}
          </MoreMenu>
        </span>
      </div>
      {/* 메모지. 고치는 중이거나 상세를 연 메모는 테두리 2 --primary (M-3 · CHANGES-1201 D) */}
      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col gap-2.5 rounded-[var(--radius-sm)] bg-[var(--memo-bg)] px-4 pt-4 pb-3.5",
          (isEditing || isDetailOpen) && "shadow-[inset_0_0_0_2px_var(--primary)]",
        )}
      >
        {isEditing ? (
          <textarea
            // 카드를 누르면 바로 쓸 수 있게 초점을 준다 (보드 07-a · 11-a)
            autoFocus
            value={text}
            aria-label="메모"
            onChange={(event) => setText(event.target.value)}
            onBlur={() => void save()}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.stopPropagation();
                setText(memo.title);
                setIsEditing(false);
              }
            }}
            className="kit-input relative z-10 min-h-16.5 w-full flex-1 resize-none bg-transparent text-sm leading-5.5 outline-none"
          />
        ) : (
          // 내용 14/22 · 줄바꿈은 그대로 · 한글 단어 안 끊김 · 웹 7줄 · 태블릿 · 모바일 3줄 (L-3)
          <span className="line-clamp-3 text-sm leading-5.5 break-keep whitespace-pre-line lg:line-clamp-7">
            {memo.title}
          </span>
        )}
        <span className="flex-1 max-lg:hidden" />
        {/* 맨 아래 줄: 왼쪽 「추가한 것」 라벨 · 오른쪽 끝 날짜 */}
        <div className="flex min-h-6 items-center gap-1.5 text-xs text-[var(--t3)]">
          <AddedLabel kind="task" count={addedTaskCount} />
          <AddedLabel kind="goal" count={addedGoalCount} />
          <span className="ml-auto shrink-0 whitespace-nowrap">
            {memoStamp(memo)}
            {saveState === "saved" ? <> · {INLINE_SAVE_TEXT.saved}</> : null}
          </span>
          {saveState === "failed" ? (
            <span className="relative z-10 text-[var(--bad)]">
              {INLINE_SAVE_TEXT.failed} ·{" "}
              <button
                type="button"
                className="kit-focus cursor-pointer underline"
                onClick={() => void save()}
              >
                {BUTTON_LABEL.retry}
              </button>
            </span>
          ) : null}
        </div>
      </div>
      <MemoDetailDrawer
        memo={memo}
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        onChanged={onChanged}
        onRequestDelete={() => setIsDeleteOpen(true)}
      />
      <ConfirmDialog
        isOpen={isDeleteOpen}
        title="메모를 지울까요?"
        text={
          addedTaskCount || addedGoalCount
            ? `추가한 태스크 ${addedTaskCount}개 · 목표 ${addedGoalCount}개는 그대로 남아요.`
            : undefined
        }
        confirmLabel={BUTTON_LABEL.delete}
        tone="danger"
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={() => {
          setIsDeleteOpen(false);
          setIsDetailOpen(false);
          void remove();
        }}
      />
    </Card>
  );
}
