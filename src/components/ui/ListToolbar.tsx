"use client";

import { useId, type ReactNode, type Ref } from "react";

import Button from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Funnel, SlidersHorizontal } from "@/components/ui/icon";
import Switch from "@/components/ui/Switch";
import { useIsCompact } from "@/components/ui/useLayer";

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
      tip={isCompact ? "필터" : undefined}
      onClick={onClick}
      className={compactClassName}
    >
      <Funnel size={16} aria-hidden />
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
      tip={isCompact ? "보기" : undefined}
      onClick={onClick}
      className={compactClassName}
    >
      <SlidersHorizontal size={16} aria-hidden />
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
 * 필터 팝오버의 스위치 줄 (보드 PR-LW-01p 「마감 지남만 3」). 40 · 이름 → 오른쪽 개수(12 --t3) → 스위치.
 *
 * @example
 * <FilterSwitchRow label="마감 지남만" count={3} checked={lateOnly} onChange={setLateOnly} />
 */
export function FilterSwitchRow({
  label,
  count,
  checked,
  onChange,
}: {
  label: string;
  /** 켜면 남는 개수 */
  count?: number;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const labelId = useId();

  return (
    <div className="flex min-h-10 items-center gap-2.5 px-2 text-sm max-md:min-h-13">
      <span id={labelId} className="flex-1">
        {label}
      </span>
      {count != null ? (
        <span className="text-xs text-[var(--t3)] tabular-nums">{count}</span>
      ) : null}
      <Switch checked={checked} onChange={onChange} labelledBy={labelId} />
    </div>
  );
}

/**
 * 필터 팝오버 맨 아래 줄 (보드 PR-LW-01p · 09f · 10c): 왼쪽 「결과 n개」 · 오른쪽 [초기화].
 *
 * @example
 * <FilterFooter resultCount={9} onReset={reset} />
 */
export function FilterFooter({
  resultCount,
  onReset,
}: {
  resultCount: number;
  onReset: () => void;
}) {
  return (
    <div className="flex items-center gap-2 px-1.5 py-1">
      <span className="flex-1 text-xs text-[var(--t3)]">결과 {resultCount}개</span>
      <Button variant="ghost" size="xs" onClick={onReset}>
        초기화
      </Button>
    </div>
  );
}
