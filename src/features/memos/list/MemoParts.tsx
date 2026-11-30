"use client";

import { useRef, useState } from "react";

import { useQuery } from "@tanstack/react-query";

import AddedLabel from "@/components/ui/AddedLabel";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { ListChecks, Target, Trash2 } from "@/components/ui/icon";
import { MenuItem, MenuSeparator, MoreMenu } from "@/components/ui/Menu";
import { useToast } from "@/components/ui/Toast";

import { BUTTON_LABEL, INLINE_SAVE_TEXT, TOAST_TEXT } from "@/content/ui";
import { useGoalMutations } from "@/features/goals/hooks/useGoalMutations";
import { deleteMemo, registerMemo, restoreMemo, updateMemo } from "@/features/memos/api/memos";
import { getProjects } from "@/features/projects/api/projects";
import { formatMonthDot } from "@/features/projects/detail/projectOverviewModel";
import { getProjectAddLockTip } from "@/features/projects/utils/projectUtils";
import { useTaskMutations } from "@/features/tasks/hooks/useTaskMutations";

import { formatRelativeTime } from "@/lib/date";
import { projectQueryKeys } from "@/lib/queryKeys";

import type { Memo } from "@/features/memos/types/memo";

// 이틀 안이면 「n시간 전 · 어제」, 그 뒤는 MM.DD (보드 T 07 「어제」 · 「11.18」)
/** 이틀 안이면 「n시간 전 · 어제」, 그 뒤는 MM.DD */
export const memoWhen = (createdAt: string) => {
  const text = formatRelativeTime(createdAt);
  return /^\d{4}\./.test(text) ? formatMonthDot(createdAt.slice(0, 10)) : text;
};

/**
 * 메모 쓰는 칸 (보드 T · M 07 · T · M 11). 카드 안 글 칸 + 오른쪽 [저장] xs, ⌘/Ctrl+Enter로도 저장.
 */
export function MemoComposer({
  onSave,
  placeholder,
  lockedTip,
}: {
  onSave: (title: string) => Promise<unknown>;
  placeholder: string;
  /** 메모를 더할 수 없는 까닭 (완료 프로젝트). 넘기면 쓰는 칸 · [저장]이 막힌다 */
  lockedTip?: string;
}) {
  const [text, setText] = useState("");
  const save = () => {
    const title = text.trim();
    if (!title) {
      return;
    }
    void onSave(title).then(() => setText(""));
  };

  return (
    <Card className="flex flex-col gap-2 px-3.5 py-3 lg:hidden">
      <textarea
        data-quick-input="memo"
        value={text}
        rows={1}
        aria-label="메모 적기"
        placeholder={placeholder}
        disabled={Boolean(lockedTip)}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            save();
          }
        }}
        className="kit-input min-h-5.5 resize-none bg-transparent text-sm leading-5.5 outline-none placeholder:text-[var(--t3)]"
      />
      <div className="flex justify-end">
        <Button
          variant="primary"
          size="xs"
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

// 새 태스크 id (목업 저장: 만든 시각을 id로)
const createTaskId = () => Date.now();

/** 웹 카드 날짜: 「11.09 작성」 · 고쳤으면 「11.10 수정」 (CHANGES-1201 B). 옛 데이터에 updatedAt이 없으면 작성 */
const memoStamp = (memo: Memo) =>
  memo.updatedAt
    ? `${formatMonthDot(memo.updatedAt.slice(0, 10))} 수정`
    : `${formatMonthDot(memo.createdAt.slice(0, 10))} 작성`;

/**
 * 메모 카드 (보드 07 · 11 · 07-a · 11-a · 07-b · 11-b). 웹은 3열 카드(16/48/16/16 · 최소 128), 태블릿 · 모바일은 한 열 14.
 * 누르면 그 자리에서 고치고(테두리 --primary) 칸을 벗어나면 바로 저장 · 「저장됨」 (REBUILD 4-3).
 * ⋯: 태스크 추가 · 목표 추가 · ─ · 삭제 (CHANGES-1201 A · 아이콘 16). 연결 바꾸기는 없앴다.
 */
export function MemoCard({ memo, onChanged }: { memo: Memo; onChanged: () => Promise<unknown> }) {
  const toast = useToast();
  const cardRef = useRef<HTMLElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [text, setText] = useState(memo.title);
  const [saveState, setSaveState] = useState<"idle" | "saved" | "failed">("idle");
  const { addGoalAsync } = useGoalMutations();
  const { data: projects = [] } = useQuery({
    queryKey: projectQueryKeys.all,
    queryFn: getProjects,
  });
  const project = projects.find((item) => item.id === memo.projectId) ?? null;
  // 완료 프로젝트의 메모는 고칠 수 없고, 추가가 막힌 프로젝트(지연 · 보류 · 완료 · 마감 지난 계획)에서는
  // 태스크 · 목표로 바꾸기도 막는다 (상태표 ST-T-01 · CHANGES-1130 G)
  const isReadOnly = project?.status === "DONE";
  // 지연 · 보류 · 완료 · 마감 지난 계획 프로젝트는 「태스크 추가」 · 「목표 추가」를 흐리게 + 까닭 툴팁 (CHANGES-1201 정할 것 4)
  const addLockTip = getProjectAddLockTip(project);
  const { createTaskMutation } = useTaskMutations(project?.id ?? "all");
  // 제목은 내용 첫 줄 (메모는 글 하나 · CHANGES-1201 E-2)
  const heading = memo.title.split("\n")[0];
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

  const toTask = async () => {
    try {
      const id = createTaskId();
      await createTaskMutation.mutateAsync({
        id,
        // 연결 없는 메모에서 만든 태스크는 프로젝트 없음(0 · 목업 저장)
        projectId: project?.id ?? 0,
        title: memo.title.split("\n")[0].slice(0, 40),
        description: "",
        status: "TODO",
        priority: "MEDIUM",
        dueDate: "",
        createdBy: 0,
        order: 0,
      });
      await registerMemo(memo.id, { kind: "task", targetId: id, projectId: project?.id ?? null });
      await onChanged();
      toast(TOAST_TEXT.memoToTask);
    } catch (error) {
      toast(error instanceof Error && error.message ? error.message : TOAST_TEXT.saveFailed);
    }
  };

  const toGoal = async () => {
    try {
      const goal = await addGoalAsync({
        projectId: project?.id ?? null,
        teamId: project?.teamId ?? null,
        title: memo.title.split("\n")[0].slice(0, 40),
        description: "",
        status: "NOT_STARTED",
        color: project?.color ?? null,
        icon: "layout",
        tags: [],
        startDate: "",
        endDate: "",
      });
      await registerMemo(memo.id, {
        kind: "goal",
        targetId: goal.id,
        projectId: project?.id ?? null,
      });
      await onChanged();
      toast(TOAST_TEXT.memoToGoal);
    } catch (error) {
      toast(error instanceof Error && error.message ? error.message : TOAST_TEXT.saveFailed);
    }
  };

  const remove = async () => {
    await deleteMemo(memo.id);
    await onChanged();
    toast(TOAST_TEXT.deleted, {
      undo: () => void restoreMemo(memo).then(onChanged),
    });
  };

  return (
    <Card
      as="li"
      ref={cardRef}
      elevated
      selected={isEditing}
      // 보드 PR-LW-11 · E-2: 웹 높이 280 · 안쪽 16 · 줄 사이 10 / 태블릿 · 모바일 14 · 사이 6
      className="flex min-w-0 flex-col gap-1.5 p-3.5 lg:min-h-70 lg:gap-2.5 lg:p-4"
    >
      {isEditing || isReadOnly ? null : (
        <button
          type="button"
          onClick={() => setIsEditing(true)}
          aria-label="메모 고치기"
          className="kit-focus absolute inset-0 cursor-text rounded-[inherit]"
        />
      )}
      {/* 맨 위 줄: 제목(16/24 · 700) + 오른쪽 끝 ⋯ — 제목은 내용 첫 줄 */}
      <div className="flex min-w-0 items-start gap-2">
        <strong className="lg:text-md min-w-0 flex-1 truncate text-sm font-normal lg:leading-6 lg:font-bold">
          {heading}
        </strong>
        <span className="relative z-10 -mr-2 shrink-0">
          <MoreMenu label="메모 메뉴" title="메모" size="xs">
            {(close) => (
              <>
                {/* 상세 보기는 메모 상세 드로어와 함께 넣는다 (CHANGES-1201 커밋 3) */}
                <MenuItem
                  icon={<ListChecks />}
                  disabled={memo.registration != null}
                  disabledTip={addLockTip}
                  onSelect={() => {
                    close();
                    void toTask();
                  }}
                >
                  태스크 추가
                </MenuItem>
                <MenuItem
                  icon={<Target />}
                  disabled={memo.registration != null}
                  disabledTip={addLockTip}
                  onSelect={() => {
                    close();
                    void toGoal();
                  }}
                >
                  목표 추가
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                  danger
                  icon={<Trash2 />}
                  onSelect={() => {
                    close();
                    void remove();
                  }}
                >
                  삭제
                </MenuItem>
              </>
            )}
          </MoreMenu>
        </span>
      </div>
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
          className="kit-input min-h-16.5 w-full flex-1 resize-none bg-transparent text-sm leading-5 outline-none"
        />
      ) : (
        // 내용 14/20 · 보조 글자색 · 6줄까지 (웹만, 태블릿 · 모바일은 제목 한 줄)
        <span className="line-clamp-6 text-sm leading-5 [overflow-wrap:anywhere] text-[var(--t2)] max-lg:hidden">
          {memo.title}
        </span>
      )}
      <span className="flex-1 max-lg:hidden" />
      {/* 맨 아래 줄: 왼쪽 「추가한 것」 라벨 · 오른쪽 끝 날짜 */}
      <div className="flex min-h-6 items-center gap-1.5 text-xs text-[var(--t3)]">
        <AddedLabel kind="task" count={addedTaskCount} />
        <AddedLabel kind="goal" count={addedGoalCount} />
        <span className="ml-auto shrink-0 whitespace-nowrap">
          <span className="max-lg:hidden">{memoStamp(memo)}</span>
          <span className="lg:hidden">{memoWhen(memo.updatedAt ?? memo.createdAt)}</span>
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
    </Card>
  );
}
