"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

import SearchDialog from "@/components/shell/SearchDialog";
import { setSearchOpen, useSearchOpen } from "@/components/shell/searchStore";
import Button from "@/components/ui/Button";
import { SearchIcon } from "@/components/ui/icon";

/** 통합 검색을 여는 버튼 · 줄에 붙이는 표시. ⌘K는 보이는 것에 초점을 두고 연다 */
export const SEARCH_TRIGGER_ATTR = "data-search-trigger";

/**
 * 헤더 검색 (태블릿 · 모바일 고스트 아이콘 버튼 · 보드 T · M 01). 웹은 헤더 검색 버튼이 없고
 * 사이드바 맨 위 검색 줄이 같은 창을 연다 (CHANGES-2026-12-06-sidebar).
 * ⌘K / Ctrl+K, 주소 `?search=1`(404 「검색하기」)로도 통합 검색(01-e · 01-f)을 연다. 닫히면 초점은 연 버튼 · 줄로 돌아온다.
 */
export default function ShellSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isOpen = useSearchOpen();
  const fromQuery = searchParams.get("search") === "1";

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        // 닫힌 뒤 초점이 연 자리로 돌아오게, 열기 전에 보이는 검색 버튼 · 줄에 초점을 둔다 (레이어는 연 순간의 초점으로 돌려준다)
        const visible = [
          ...document.querySelectorAll<HTMLElement>(`[${SEARCH_TRIGGER_ATTR}]`),
        ].find((element) => element.getClientRects().length > 0);
        visible?.focus({ preventScroll: true });
        setSearchOpen(true);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const close = () => {
    setSearchOpen(false);
    if (fromQuery) {
      router.replace(pathname, { scroll: false });
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        aria-label="검색"
        onClick={() => setSearchOpen(true)}
        className="lg:hidden"
        {...{ [SEARCH_TRIGGER_ATTR]: "" }}
      >
        <SearchIcon size={18} aria-hidden />
      </Button>
      <SearchDialog isOpen={isOpen || fromQuery} onClose={close} />
    </>
  );
}
