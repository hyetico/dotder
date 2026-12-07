"use client";

import { useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import FloatingAddButton from "@/components/ui/FloatingAddButton";
import { MemoIcon, SearchIcon } from "@/components/ui/icon";
import { MobileSearchRow, SearchButton } from "@/components/ui/ListToolbar";
import QuickAddSheet from "@/components/ui/QuickAddSheet";
import SearchField from "@/components/ui/SearchField";
import { useToast } from "@/components/ui/Toast";

import { QUICK_ADD_PLACEHOLDER, TOAST_TEXT } from "@/content/ui";
import { createMemo } from "@/features/memos/api/memos";
import { MemoCard, MemoComposer } from "@/features/memos/list/MemoParts";
import { getProjectAddLockTip, isProjectDelayed } from "@/features/projects/utils/projectUtils";

import { cn } from "@/lib/cn";
import { memoQueryKeys, projectQueryKeys } from "@/lib/queryKeys";

import type { Memo } from "@/features/memos/types/memo";
import type { Project } from "@/features/projects/types/project";

type ProjectMemosTabProps = {
  project: Project;
  memos: Memo[];
};

/**
 * 상세 메모 탭 (보드 07 · 07-a · 07-b · 프로토타입 memosBlock).
 * 메모 쓰기 카드(「메모 입력」 · [저장] · CHANGES-1201 M-13 · M-14) → 메모 카드 3열(사이 16): 글 3줄 · 날짜 + 연결 목표 · ⋯(오른쪽 위 10).
 * 카드를 누르면 그 자리에서 고치고(테두리 --primary), 칸을 벗어나면 바로 저장 · 「저장됨」 (REBUILD 4-3).
 */
export default function ProjectMemosTab({ project, memos }: ProjectMemosTabProps) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: memoQueryKeys.all }),
      queryClient.invalidateQueries({ queryKey: projectQueryKeys.all }),
    ]);
  // 보류 · 완료 · 지연 프로젝트에는 새 메모도 더할 수 없다 (상태표 ST-T-01 · PRD 「지연」 · CHANGES-1201 M-15). 이미 있는 메모는 고칠 수 있다
  const addLockTip =
    project.status === "DONE" || project.status === "ON_HOLD" || isProjectDelayed(project)
      ? getProjectAddLockTip(project)
      : undefined;
  const [isQuickOpen, setIsQuickOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const visible = memos.filter((memo) => memo.title.includes(query.trim()));
  const create = useMutation({
    mutationFn: (title: string) => createMemo({ title, body: "", projectId: project.id }),
    onSuccess: refresh,
  });

  return (
    <>
      {/* 메모 쓰기 카드 1종 (CHANGES-1201 M-13): 웹 · 태블릿 · 모바일 모두 메모 페이지(11)와 같은 카드 */}
      <MemoComposer
        size="wide"
        placeholder={QUICK_ADD_PLACEHOLDER.memo}
        lockedTip={addLockTip}
        onSave={(title) => create.mutateAsync(title).catch(() => toast(TOAST_TEXT.saveFailed))}
      />
      {/* 태블릿만 (모바일은 떠 있는 [＋ 메모 추가] → 빠른 추가 시트 · Guide ①-2 · ③-2) */}
      <div className="hidden md:max-lg:block">
        <MemoComposer
          placeholder={QUICK_ADD_PLACEHOLDER.memo}
          lockedTip={addLockTip}
          onSave={(title) => create.mutateAsync(title).catch(() => toast(TOAST_TEXT.saveFailed))}
        />
      </div>
      {/* 도구 줄 — 검색만 (필터 · 보기 없음 · M-016 · 보드 07): 웹 · 태블릿 검색 칸 200 오른쪽 · 모바일 [검색] → 도구 줄 자리 검색 칸 + [취소] */}
      {isSearchOpen ? (
        <MobileSearchRow
          value={query}
          onChange={setQuery}
          placeholder="메모 검색"
          resultCount={visible.length}
          onCancel={() => {
            setQuery("");
            setIsSearchOpen(false);
          }}
        />
      ) : null}
      <div className={cn("flex items-center justify-end", isSearchOpen && "max-md:hidden")}>
        <div className="w-50 max-md:hidden">
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="메모 검색"
            ariaLabel="메모 검색"
            disabled={memos.length === 0}
          />
        </div>
        <SearchButton
          label="메모 검색"
          disabled={memos.length === 0}
          onClick={() => setIsSearchOpen(true)}
        />
      </div>
      {memos.length === 0 ? (
        <EmptyState icon={<MemoIcon size={48} />} title="아직 메모가 없어요" />
      ) : visible.length === 0 ? (
        // 검색 결과 없음 (Guide ⑤ 「조건별 상태」 · 메모 페이지와 같음)
        <EmptyState
          icon={<SearchIcon size={48} />}
          title={`‘${query.trim()}’와 일치하는 메모가 없어요`}
          text="검색어를 확인하거나 다른 말로 찾아 보세요."
          actions={<Button onClick={() => setQuery("")}>검색어 지우기</Button>}
        />
      ) : (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-4 lg:gap-5">
          {visible.map((memo) => (
            <MemoCard key={memo.id} memo={memo} onChanged={refresh} />
          ))}
        </ul>
      )}
      {/* 모바일: 목록 아래 여백 88 (떠 있는 버튼에 마지막 줄이 가리지 않게 · Layout ①) */}
      <span aria-hidden className="block h-22 md:hidden" />
      <FloatingAddButton
        label="메모 추가"
        lockedTip={addLockTip}
        isHidden={isQuickOpen}
        onClick={() => setIsQuickOpen(true)}
      />
      <QuickAddSheet
        isOpen={isQuickOpen}
        onClose={() => setIsQuickOpen(false)}
        target={project.name}
        placeholder={QUICK_ADD_PLACEHOLDER.memo}
        isMultiline
        onSubmit={(title) =>
          void create.mutateAsync(title).catch(() => toast(TOAST_TEXT.saveFailed))
        }
      />
    </>
  );
}
