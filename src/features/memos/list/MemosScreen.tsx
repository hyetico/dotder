"use client";

import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { usePageMeta } from "@/components/shell/PageMeta";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { ChevronDown, Inbox, Search } from "@/components/ui/icon";
import PageTitle from "@/components/ui/PageTitle";
import SearchField from "@/components/ui/SearchField";
import { useToast } from "@/components/ui/Toast";

import { BUTTON_LABEL, TOAST_TEXT } from "@/content/ui";
import { createMemo, getMemos } from "@/features/memos/api/memos";
import { MemoCard, MemoComposer } from "@/features/memos/list/MemoParts";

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
  const [text, setText] = useState("");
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

  usePageMeta("메모");

  // 프로젝트 메모는 여기에 나오지 않는다 (CHANGES-1201 A)
  const own = memos.filter((memo) => memo.projectId == null);
  // 메모가 0개면 검색을 못 쓰게 하고 비운다 (첫 메모가 가려지지 않게)
  const isEmpty = !isLoading && own.length === 0;
  if (isEmpty && query !== "") {
    setQuery("");
  }

  const visible = own.filter((memo) => memo.title.includes(query.trim()));
  const shown = visible.slice(0, shownCount);

  const save = (title: string) =>
    create
      .mutateAsync(title)
      .then(() => toast(TOAST_TEXT.saved))
      .catch(() => toast(TOAST_TEXT.saveFailed));

  const saveComposer = () => {
    const title = text.trim();
    if (!title) {
      return;
    }
    void save(title).then(() => setText(""));
  };

  return (
    <div className="min-h-full bg-[var(--bg)]">
      <div className="mx-auto flex w-full max-w-320 flex-col gap-3 px-4 pt-6 pb-8 md:px-6 md:pt-8 lg:gap-6 lg:px-10 lg:pt-10 lg:pb-16">
        <PageTitle
          className="max-lg:hidden"
          summary="떠오른 생각을 모아 두는 곳이에요. ⋯에서 태스크 · 목표로 추가할 수 있어요. 프로젝트 메모는 각 프로젝트의 메모 탭에서 써요."
        >
          메모
        </PageTitle>

        {/* 웹 쓰는 카드 (보드 11) */}
        <Card field className="flex flex-col gap-3 p-4 max-lg:hidden">
          <textarea
            data-quick-input="memo"
            value={text}
            aria-label="메모 입력"
            placeholder="메모 입력"
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                saveComposer();
              }
            }}
            className="kit-input min-h-16 resize-none bg-transparent text-sm leading-5.5 outline-none placeholder:text-[var(--t3)]"
          />
          {/* 늘 보이던 「⌘ Enter」 표시는 뺐다 (L-3 · 키는 그대로 동작) */}
          <div className="flex items-center gap-2">
            <span className="flex-1" />
            <Button variant="primary" size="sm" disabled={!text.trim()} onClick={saveComposer}>
              {BUTTON_LABEL.save}
            </Button>
          </div>
        </Card>
        {/* 태블릿 · 모바일 쓰는 칸 (보드 T · M 11) */}
        <MemoComposer placeholder="메모 입력" onSave={save} />

        {/* 도구 줄 (M-1): 웹 검색 240 · 태블릿 · 모바일 검색 아이콘 36 → 누르면 검색 칸 */}
        <div className="flex items-center gap-2">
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
            className="lg:hidden"
            onClick={() => setIsSearchOpen((open) => !open)}
          >
            <Search size={16} aria-hidden />
          </Button>
        </div>
        {isSearchOpen ? (
          <div className="lg:hidden">
            <SearchField
              value={query}
              onChange={setQuery}
              placeholder="메모 검색"
              ariaLabel="메모 검색"
            />
          </div>
        ) : null}

        {visible.length === 0 ? (
          <EmptyState
            icon={<Inbox size={24} />}
            title={own.length ? "조건에 맞는 메모가 없어요" : "아직 메모가 없어요"}
            text={own.length ? "다른 검색어를 입력해 보세요." : "위 입력칸에 메모를 추가해 보세요."}
          />
        ) : (
          <>
            <ul className="grid grid-cols-1 gap-3 lg:grid-cols-4 lg:gap-5">
              {shown.map((memo) => (
                <MemoCard key={memo.id} memo={memo} onChanged={refresh} />
              ))}
            </ul>
            {/* 더 보기 secondary sm + 아래 「12개 중 8개」 · 다 보면 「메모 n개를 모두 봤어요」 (L-3 · 보드 MU-W-P3) */}
            {visible.length > shown.length ? (
              <div className="flex flex-col items-center gap-2">
                <Button size="sm" onClick={() => setShownCount((count) => count + PAGE_SIZE)}>
                  <ChevronDown size={16} aria-hidden />
                  이전 메모 {visible.length - shown.length}개 더 보기
                </Button>
                <span className="text-xs text-[var(--t3)]">
                  {visible.length}개 중 {shown.length}개
                </span>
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
