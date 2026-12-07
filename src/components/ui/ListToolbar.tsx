"use client";

import { type ReactNode, type Ref } from "react";

import Button from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { FilterIcon, SearchIcon, ViewIcon } from "@/components/ui/icon";
import SearchField from "@/components/ui/SearchField";
import { useIsCompact } from "@/components/ui/useLayer";

import { BUTTON_LABEL } from "@/content/ui";

import { cn } from "@/lib/cn";

type ToolbarButtonProps = {
  ref?: Ref<HTMLButtonElement>;
  /** 연 팝오버가 열려 있다 */
  isOpen: boolean;
  onClick: () => void;
  /** 데이터가 0개라 못 누른다 (자리는 그대로) */
  disabled?: boolean;
};

// 태블릿 · 모바일은 아이콘 버튼 36 (글은 읽는 이름 · 툴팁, CHANGES-1201 M-1)
const compactClassName = "max-lg:min-w-[var(--btn-h-sm)] max-lg:justify-center max-lg:px-2";

/**
 * 목록 막대 오른쪽 [필터] 버튼 (보드 PR-LW-10t2 · CHANGES-1201 M-1). secondary sm · 깔때기 16 + 「필터」.
 * 켜진 조건이 있으면 글자 옆에 숫자 배지(18 · 둥근 끝 · --primary)만 붙고, 테두리 색은 그대로다.
 * 태블릿 · 모바일은 아이콘 버튼 36 (배지는 그대로).
 *
 * @example
 * <FilterButton ref={filterRef} count={2} isOpen={open} onClick={toggle} />
 */
export function FilterButton({
  ref,
  count,
  isOpen,
  onClick,
  disabled = false,
}: ToolbarButtonProps & {
  /** 켜진 조건 수. 0이면 배지 없음 */
  count: number;
}) {
  const isCompact = useIsCompact();

  return (
    <Button
      ref={ref}
      size="sm"
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      aria-disabled={disabled || undefined}
      aria-label={count > 0 ? `필터 ${count}개 적용` : "필터"}
      tip={isCompact && !isOpen ? "필터" : undefined}
      onClick={onClick}
      className={compactClassName}
    >
      <FilterIcon size={16} aria-hidden />
      <span className="max-lg:hidden">필터</span>
      {count > 0 ? (
        <span className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-[var(--radius-full)] bg-[var(--primary)] px-1.25 text-xs leading-4.5 text-[var(--on-primary)] tabular-nums">
          {count}
        </span>
      ) : null}
    </Button>
  );
}

/**
 * 목록 막대 오른쪽 [보기] 버튼 (보드 PR-LW-01j · 09e · 10e). secondary sm · 조절 아이콘 16 + 「보기」.
 * 보기 방식 · 정렬 · 묶기 팝오버를 연다. 태블릿 · 모바일은 아이콘 버튼 36 (CHANGES-1201 M-1).
 *
 * @example
 * <ViewButton ref={viewRef} isOpen={open} onClick={toggle} />
 */
export function ViewButton({ ref, isOpen, onClick, disabled = false }: ToolbarButtonProps) {
  const isCompact = useIsCompact();

  return (
    <Button
      ref={ref}
      size="sm"
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      aria-disabled={disabled || undefined}
      aria-label="보기"
      tip={isCompact && !isOpen ? "보기" : undefined}
      onClick={onClick}
      className={compactClassName}
    >
      <ViewIcon size={16} aria-hidden />
      <span className="max-lg:hidden">보기</span>
    </Button>
  );
}

export type AppliedFilter = {
  key: string;
  /** 칩 글. 예: 「프로젝트: Portfolio Website」 · 「마감 지남만」 */
  label: ReactNode;
  /** × 읽는 이름에 쓰는 글 */
  name: string;
  onRemove: () => void;
};

/**
 * 막대 아래 칩 줄 (보드 PR-LW-10d · CHANGES-1201 M-1). 칩 28마다 ✕ 12 해제, 끝에 [필터 초기화] ghost xs.
 * 조건이 없으면 그리지 않는다.
 *
 * @example
 * <AppliedFilters items={[{ key: "late", label: "마감 지남만", name: "마감 지남만", onRemove: () => setLateOnly(false) }]} onReset={reset} />
 */
export function AppliedFilters({
  items,
  onReset,
  className,
}: {
  items: AppliedFilter[];
  onReset: () => void;
  className?: string;
}) {
  if (items.length === 0) {
    return null;
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {items.map((item) => (
        <Chip key={item.key} selected onRemove={item.onRemove} removeLabel={`${item.name} 지우기`}>
          {item.label}
        </Chip>
      ))}
      <Button variant="ghost" size="xs" onClick={onReset}>
        필터 초기화
      </Button>
    </div>
  );
}

/**
 * 모바일 도구 줄 [검색] 아이콘 36 (필터 · 보기 앞 · Layout 「도구 줄」 · FX-M-05 ①).
 * 768 이상에서는 숨는다 — 웹 · 태블릿은 화면마다 검색 칸을 그대로 둔다.
 *
 * @example
 * <SearchButton label="프로젝트 검색" onClick={() => setIsSearchOpen(true)} disabled={isEmpty} />
 */
export function SearchButton({
  label,
  onClick,
  disabled = false,
}: {
  /** 읽는 이름 · 툴팁. 예: 「프로젝트 검색」 */
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Button
      size="sm"
      aria-label={label}
      tip={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(compactClassName, "md:hidden")}
    >
      <SearchIcon size={16} aria-hidden />
    </Button>
  );
}

/**
 * 모바일 검색 줄 — [검색]을 누르면 도구 줄 자리에 들어간다 (Layout 「도구 줄」 · Guide ④ · FX-M-05 ①–③).
 * 검색 칸 폭 가득(높이 40 · 글자 16 · ✕) + [취소], 글자가 있으면 아래 12에 「검색 결과 n개 · 「검색어」」.
 * [취소]는 검색어를 지우고 원래 도구 줄로 돌아간다. 768 이상에서는 그리지 않는다.
 *
 * @example
 * {isSearchOpen ? <MobileSearchRow value={q} onChange={setQ} placeholder="프로젝트 검색" resultCount={9} onCancel={close} /> : null}
 */
export function MobileSearchRow({
  value,
  onChange,
  placeholder,
  resultCount,
  onCancel,
}: {
  value: string;
  onChange: (value: string) => void;
  /** 안내 글 · 읽는 이름. 예: 「프로젝트 검색」 */
  placeholder: string;
  /** 지금 검색어로 걸러진 개수 */
  resultCount: number;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 md:hidden">
      <div className="flex items-center gap-2">
        <SearchField
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          ariaLabel={placeholder}
          size="md"
          autoFocus
          isClearable
          className="[&_input]:text-base"
        />
        <Button variant="ghost" size="sm" onClick={onCancel} className="shrink-0">
          {BUTTON_LABEL.cancel}
        </Button>
      </div>
      {value.trim() ? (
        <p className="text-xs text-[var(--t3)]">
          검색 결과 {resultCount}개 · 「{value.trim()}」
        </p>
      ) : null}
    </div>
  );
}
