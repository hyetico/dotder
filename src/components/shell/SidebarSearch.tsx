"use client";

import { setSearchOpen, useSearchOpen } from "@/components/shell/searchStore";
import { SEARCH_TRIGGER_ATTR } from "@/components/shell/ShellSearch";
import { SearchIcon } from "@/components/ui/icon";

import { cn } from "@/lib/cn";

/**
 * 사이드바 통합 검색 줄 (CMP-Search 「통합 검색 칸 — 사이드바」 · CMP-Nav). 로고 줄 아래 · 위아래 8.
 * 메뉴 줄과 같은 모양(36 · 안쪽 0 12 · 아이콘 18 + 「검색」 · 사이 8 · 모서리 8) · 평소 바탕 없음 ·
 * 호버 · 검색 창(01-e)이 열린 동안 --nav-hover. 입력하는 칸이 아니라 창을 여는 버튼이다.
 *
 * @example
 * <SidebarSearch />
 */
export default function SidebarSearch() {
  const isOpen = useSearchOpen();

  return (
    <button
      type="button"
      aria-label="통합 검색"
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      onClick={() => setSearchOpen(true)}
      className={cn(
        "kit-focus my-2 flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] px-3 text-left text-sm text-[var(--text)] transition-colors duration-120 hover:bg-[var(--nav-hover)]",
        isOpen && "bg-[var(--nav-hover)]",
      )}
      {...{ [SEARCH_TRIGGER_ATTR]: "" }}
    >
      <SearchIcon size={18} aria-hidden className="shrink-0 text-[var(--nav-icon)]" />
      <span className="flex-1">검색</span>
    </button>
  );
}
