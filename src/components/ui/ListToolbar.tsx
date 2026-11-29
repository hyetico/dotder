"use client";

import { useId, type ReactNode, type Ref } from "react";

import Button from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Funnel, SlidersHorizontal } from "@/components/ui/icon";
import Switch from "@/components/ui/Switch";

import { cn } from "@/lib/cn";

type ToolbarButtonProps = {
  ref?: Ref<HTMLButtonElement>;
  /** 연 팝오버가 열려 있다 */
  isOpen: boolean;
  onClick: () => void;
  /** 데이터가 0개라 못 누른다 (자리는 그대로) */
  disabled?: boolean;
};

/**
 * 목록 막대 오른쪽 [필터] 버튼 (보드 PR-LW-10t2). secondary sm · 깔때기 16 + 「필터」.
 * 켜진 조건이 있으면 글자 옆에 숫자 배지(18 · 둥근 끝 · --primary)만 붙고, 테두리 색은 그대로다.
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
  return (
    <Button
      ref={ref}
      size="sm"
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      aria-disabled={disabled || undefined}
      onClick={onClick}
    >
      <Funnel size={16} aria-hidden />
      필터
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
 * 보기 방식 · 정렬 · 묶기 팝오버를 연다.
 *
 * @example
 * <ViewButton ref={viewRef} isOpen={open} onClick={toggle} />
 */
export function ViewButton({ ref, isOpen, onClick, disabled = false }: ToolbarButtonProps) {
  return (
    <Button
      ref={ref}
      size="sm"
      aria-haspopup="listbox"
      aria-expanded={isOpen}
      aria-disabled={disabled || undefined}
      onClick={onClick}
    >
      <SlidersHorizontal size={16} aria-hidden />
      보기
    </Button>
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

export type AppliedFilter = {
  key: string;
  /** 칩 글. 예: 「프로젝트: Portfolio Website」 · 「마감 지남만」 */
  label: ReactNode;
  /** × 읽는 이름에 쓰는 글 */
  name: string;
  onRemove: () => void;
};

/**
 * 막대 아래 「적용된 필터」 칩 줄 (보드 PR-LW-10t2). 칩마다 × 해제, 끝에 [초기화]. 조건이 없으면 그리지 않는다.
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
      <span className="text-xs text-[var(--t3)]">적용된 필터</span>
      {items.map((item) => (
        <Chip key={item.key} selected onRemove={item.onRemove} removeLabel={`${item.name} 지우기`}>
          {item.label}
        </Chip>
      ))}
      <Button variant="ghost" size="sm" onClick={onReset}>
        초기화
      </Button>
    </div>
  );
}
