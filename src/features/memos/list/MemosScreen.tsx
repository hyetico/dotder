"use client";

import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { usePageMeta } from "@/components/shell/PageMeta";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { Inbox } from "@/components/ui/icon";
import PageTitle from "@/components/ui/PageTitle";
import SearchField from "@/components/ui/SearchField";
import { useToast } from "@/components/ui/Toast";

import { BUTTON_LABEL, TOAST_TEXT } from "@/content/ui";
import { getGoals } from "@/features/goals/api/goals";
import { createMemo, getMemos } from "@/features/memos/api/memos";
import { MemoCard, MemoComposer } from "@/features/memos/list/MemoParts";

import { goalQueryKeys, memoQueryKeys, projectQueryKeys } from "@/lib/queryKeys";

// 처음에 보이는 카드 수. 나머지는 「이전 메모 N개 더 보기」 (보드 11)
const PAGE_SIZE = 6;

/**
 * 메모 페이지 (보드 PR-L?-11 · CHANGES-1201 A · B). 프로젝트 없는 메모만 보인다 — 프로젝트 메모는 각 프로젝트의 메모 탭에서 쓴다.
 * 웹: 제목 「메모」 + 안내 → 쓰는 카드(글 칸 · ⌘ Enter · [저장]) → 검색 240 → 카드 · 「이전 메모 N개 더 보기」.
 * 태블릿 · 모바일: 쓰는 칸 + 한 열 카드. 탭 · 칸(전체 · 연결 없음 · 이번 주) · 연결 고르기는 없앴다.
 */
export default function MemosScreen() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);

  const { data: memos = [], isLoading } = useQuery({
    queryKey: memoQueryKeys.all,
    queryFn: getMemos,
  });
  const { data: goals = [] } = useQuery({
    queryKey: goalQueryKeys.list("all"),
    queryFn: () => getGoals("all"),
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
  const shown = showAll ? visible : visible.slice(0, PAGE_SIZE);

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
        <Card className="flex flex-col gap-3 p-4 max-lg:hidden">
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
          <div className="flex items-center gap-2">
            <span className="flex-1" />
            <span className="text-xs text-[var(--t3)]">⌘ Enter</span>
            <Button variant="primary" size="sm" disabled={!text.trim()} onClick={saveComposer}>
              {BUTTON_LABEL.save}
            </Button>
          </div>
        </Card>
        {/* 태블릿 · 모바일 쓰는 칸 (보드 T · M 11) */}
        <MemoComposer placeholder="메모 입력" onSave={save} />

        <div className="flex items-center gap-2 max-lg:hidden">
          <span className="flex-1" />
          <div className="w-60">
            <SearchField
              value={query}
              onChange={setQuery}
              placeholder="메모 검색"
              ariaLabel="메모 검색"
              disabled={isEmpty}
            />
          </div>
        </div>

        {visible.length === 0 ? (
          <EmptyState
            icon={<Inbox size={24} />}
            title={own.length ? "조건에 맞는 메모가 없어요" : "아직 메모가 없어요"}
            text={own.length ? "다른 검색어를 입력해 보세요." : "위 입력칸에 메모를 추가해 보세요."}
          />
        ) : (
          <>
            <ul className="grid grid-cols-1 gap-3 lg:grid-cols-3 lg:gap-4">
              {shown.map((memo) => (
                <MemoCard
                  key={memo.id}
                  memo={memo}
                  goals={goals}
                  link="project"
                  onChanged={refresh}
                />
              ))}
            </ul>
            {visible.length > shown.length ? (
              <Button
                variant="ghost"
                size="sm"
                className="self-center"
                onClick={() => setShowAll(true)}
              >
                이전 메모 {visible.length - shown.length}개 더 보기
              </Button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
