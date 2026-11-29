"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import SearchDialog from "@/components/shell/SearchDialog";
import Button from "@/components/ui/Button";
import { Search } from "@/components/ui/icon";

import { useIsClient } from "@/hooks/useIsClient";

/**
 * 헤더 검색 (보드 01 헤더 · 11.29). 웹: 테두리 아이콘 버튼(secondary sm 36 · 돋보기 18 · 툴팁 「검색 (⌘K)」),
 * 태블릿 · 모바일: 고스트 아이콘 버튼.
 * ⌘K / Ctrl+K, 주소 `?search=1`(404 「검색하기」)로도 통합 검색(01-e · 01-f)을 연다. 닫히면 초점은 이 버튼으로 돌아온다.
 */
export default function ShellSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isOpen, setIsOpen] = useState(false);
  const webRef = useRef<HTMLButtonElement>(null);
  const compactRef = useRef<HTMLButtonElement>(null);
  // 서버 그리기와 첫 그리기는 ⌘K로 두고, 브라우저에 붙은 뒤 Mac이 아니면 Ctrl K로 (하이드레이션 차이 방지)
  const isClient = useIsClient();
  const isMac = !isClient || /Mac|iPhone|iPad/.test(navigator.userAgent);
  const tip = isMac ? "검색 (⌘K)" : "검색 (Ctrl K)";
  const fromQuery = searchParams.get("search") === "1";

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        // 닫힌 뒤 초점이 이 버튼으로 돌아오게, 열기 전에 버튼에 초점을 둔다 (레이어는 연 순간의 초점으로 돌려준다)
        const visible = [webRef.current, compactRef.current].find(
          (button) => button && button.getClientRects().length > 0,
        );
        visible?.focus({ preventScroll: true });
        setIsOpen(true);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const close = () => {
    setIsOpen(false);
    if (fromQuery) {
      router.replace(pathname, { scroll: false });
    }
  };

  return (
    <>
      {/* 웹: 테두리 아이콘 버튼 36 (Layout Spec 03 · 11.29) */}
      <Button
        ref={webRef}
        variant="secondary"
        size="sm"
        iconOnly
        aria-label="검색"
        tip={tip}
        onClick={() => setIsOpen(true)}
        className="max-lg:hidden"
      >
        <Search size={18} aria-hidden />
      </Button>
      <Button
        ref={compactRef}
        variant="ghost"
        size="sm"
        iconOnly
        aria-label="검색"
        onClick={() => setIsOpen(true)}
        className="lg:hidden"
      >
        <Search size={18} aria-hidden />
      </Button>
      <SearchDialog isOpen={isOpen || fromQuery} onClose={close} />
    </>
  );
}
