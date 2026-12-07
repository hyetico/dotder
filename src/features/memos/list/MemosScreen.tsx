"use client";

import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { usePageMeta } from "@/components/shell/PageMeta";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import { MemoIcon, SearchIcon } from "@/components/ui/icon";
import { MobileSearchRow, SearchButton } from "@/components/ui/ListToolbar";
import PageTitle from "@/components/ui/PageTitle";
import SearchField from "@/components/ui/SearchField";
import { useToast } from "@/components/ui/Toast";

import { TOAST_TEXT } from "@/content/ui";
import { createMemo, getMemos } from "@/features/memos/api/memos";
import { MemoCard, MemoComposer } from "@/features/memos/list/MemoParts";

import { cn } from "@/lib/cn";
import { memoQueryKeys, projectQueryKeys } from "@/lib/queryKeys";

// 처음에 보이는 카드 수 · 「이전 메모 N개 더 보기」로 더 보이는 수 (웹 4열 × 2줄 · Guide 07 · CHANGES-1201 K-4)
const PAGE_SIZE = 8;

/**
 * 메모 페이지 (보드 PR-L?-11 · CHANGES-1201 A · B). 프로젝트 없는 메모만 보인다 — 프로젝트 메모는 각 프로젝트의 메모 탭에서 쓴다.
 * 웹: 제목 「메모」 + 안내 → 쓰는 카드(글 칸 · [저장], ⌘ Enter로도 저장) → 검색 240 → 핀 메모 4열 · 「이전 메모 N개 더 보기」.
 * 태블릿 · 모바일: 쓰는 칸 → 검색 아이콘 → 한 열 핀 메모. 메모 필터 · 보기는 내용이 정해지지 않아 아직 없다.
 */
export default function MemosScreen() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [shownCount, setShownCount] = useState(PAGE_SIZE);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const { data: memos = [], isLoading } = useQuery({
    queryKey: memoQueryKeys.all,
    queryFn: getMemos,
  });
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: memoQueryKeys.all }),
      queryClient.invalidateQueries({ queryKey: projectQueryKeys.all }),
    ]);
  const create = useMutation({
    mutationFn: (title: string) => createMemo({ title, body: "", projectId: null }),
    onSuccess: refresh,
  });

  // 프로젝트 메모는 여기에 나오지 않는다 (CHANGES-1201 A)
  const own = memos.filter((memo) => memo.projectId == null);
  // 총 개수는 제목 아래 한 줄 (CHANGES-1201 M-11): 웹 h1 아래 · 태블릿 · 모바일 헤더 제목 아래
  usePageMeta("메모", `${own.length}개`);
  // 메모가 0개면 검색을 못 쓰게 하고 비운다 (첫 메모가 가려지지 않게)
  const isEmpty = !isLoading && own.length === 0;
  if (isEmpty && query !== "") {
    setQuery("");
  }

  const visible = own.filter((memo) => memo.title.includes(query.trim()));
  const shown = visible.slice(0, shownCount);

  const save = (title: string) =>
    // 목록에 바로 보여 토스트는 띄우지 않는다 (Guide ⑤ 토스트 없음 · 실패만 알림)
    create.mutateAsync(title).catch(() => toast(TOAST_TEXT.saveFailed));

  return (
    <div className="min-h-full bg-[var(--bg)]">
      <div className="mx-auto flex w-full max-w-320 flex-col gap-3 px-4 pt-6 pb-8 md:px-6 md:pt-8 lg:gap-6 lg:px-10 lg:pt-10 lg:pb-16">
        <PageTitle className="max-lg:hidden" summary={`${own.length}개`}>
          메모
        </PageTitle>

        {/* 메모 쓰기 카드 (보드 11 · T · M 11 · CHANGES-1201 M-13) */}
        <MemoComposer size="wide" placeholder="메모 입력" onSave={save} />
        <MemoComposer placeholder="메모 입력" onSave={save} />

        {/* 모바일: [검색]을 누르면 도구 줄 자리가 검색 칸 + [취소] (FX-M-05) */}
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
        {/* 도구 줄 (M-1): 웹 검색 240 · 태블릿 검색 아이콘 → 아래 검색 칸 · 모바일 [검색] → 도구 줄 자리 */}
        <div className={cn("flex items-center gap-2", isSearchOpen && "max-md:hidden")}>
          <span className="flex-1" />
          <div className="w-60 max-lg:hidden">
            <SearchField
              value={query}
              onChange={setQuery}
              placeholder="메모 검색"
              ariaLabel="메모 검색"
              disabled={isEmpty}
            />
          </div>
          <Button
            size="sm"
            iconOnly
            aria-label="메모 검색"
            tip="메모 검색"
            aria-expanded={isSearchOpen}
            disabled={isEmpty}
            className="max-md:hidden lg:hidden"
            onClick={() => setIsSearchOpen((open) => !open)}
          >
            <SearchIcon size={18} aria-hidden />
          </Button>
          <SearchButton
            label="메모 검색"
            disabled={isEmpty}
            onClick={() => setIsSearchOpen(true)}
          />
        </div>
        {isSearchOpen ? (
          <div className="hidden md:max-lg:block">
            <SearchField
              value={query}
              onChange={setQuery}
              placeholder="메모 검색"
              ariaLabel="메모 검색"
            />
          </div>
        ) : null}

        {visible.length === 0 ? (
          own.length ? (
            // 검색 결과 없음 (Guide ⑤ 「조건별 상태」)
            <EmptyState
              icon={<SearchIcon size={48} />}
              title={`‘${query.trim()}’와 일치하는 메모가 없어요`}
              text="검색어를 확인하거나 다른 말로 찾아 보세요."
              actions={<Button onClick={() => setQuery("")}>검색어 지우기</Button>}
            />
          ) : (
            // 데이터 없음은 제목만 (Guide 14 · CHANGES-1201 M-26)
            <EmptyState icon={<MemoIcon size={48} />} title="아직 메모가 없어요" />
          )
        ) : (
          <>
            <ul className="grid grid-cols-1 gap-3 lg:grid-cols-4 lg:gap-5">
              {shown.map((memo) => (
                <MemoCard key={memo.id} memo={memo} onChanged={refresh} />
              ))}
            </ul>
            {/* 더 보기 secondary sm · 「12개 중 8개」 글은 뺌 (M-11) · 다 보면 「메모 n개를 모두 봤어요」 (L-3 · 보드 MU-W-P3) */}
            {visible.length > shown.length ? (
              <div className="flex flex-col items-center py-2">
                {/* 아이콘 없음 (M-12) */}
                <Button size="sm" onClick={() => setShownCount((count) => count + PAGE_SIZE)}>
                  이전 메모 {visible.length - shown.length}개 더 보기
                </Button>
              </div>
            ) : visible.length > PAGE_SIZE ? (
              <span className="self-center text-xs text-[var(--t3)]">
                메모 {visible.length}개를 모두 봤어요
              </span>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
