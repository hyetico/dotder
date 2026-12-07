"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import SearchDialog from "@/components/shell/SearchDialog";
import Button from "@/components/ui/Button";
import { SearchIcon } from "@/components/ui/icon";

/**
 * 헤더 검색 (보드 01 헤더 · 11.29). 웹: 테두리 아이콘 버튼(secondary sm 36 · 돋보기 18 · 툴팁 「검색」),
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
        // 단축키는 툴팁에 적지 않는다 (단축키 안내 창에만 · docs/03)
        tip="검색"
        onClick={() => setIsOpen(true)}
        className="max-lg:hidden"
      >
        <SearchIcon size={18} aria-hidden />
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
        <SearchIcon size={18} aria-hidden />
      </Button>
      <SearchDialog isOpen={isOpen || fromQuery} onClose={close} />
    </>
  );
}
