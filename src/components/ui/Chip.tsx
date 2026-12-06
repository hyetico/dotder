import { CloseIcon } from "@/components/ui/icon";

import { cn } from "@/lib/cn";

import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";

type ChipProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  /** 켜짐 (진한 선 + 진한 글자 600, --chip-on-*). 토글이면 `aria-pressed`로 읽힌다 */
  selected?: boolean;
  /** 왼쪽 아이콘 16 */
  icon?: ReactNode;
  /** 오른쪽 숫자 (12 · 꺼짐 --t3) */
  count?: number;
  /**
   * 못 누름 (데이터가 0개일 때 도구 줄). 40% · `aria-disabled` · 누르거나 Tab으로 들어오지 않는다.
   * 선택 표시는 끈다
   */
  disabled?: boolean;
  /**
   * 넘기면 도구 줄 아래 「태그 칩」으로 그린다 (보드 PR-LW-10d · CHANGES-1201 M-1): 28 · 둥근 끝 · --border 선 · 12 + ✕ 12 해제.
   * 칩 자체는 누를 수 없고 × 버튼만 누른다
   */
  onRemove?: () => void;
  /** × 읽는 이름. 예: 「마감 지남만 지우기」 */
  removeLabel?: string;
  ref?: Ref<HTMLButtonElement>;
  children: ReactNode;
};

/**
 * 도구 줄 칩 (프로토타입 .chip, 예: 「마감 지남만 3」). 36 · 좌우 12 · 모서리 8 · 테두리 --border.
 *
 * @example
 * <Chip selected={lateOnly} onClick={toggle} icon={<CircleAlert size={16} />} count={3}>마감 지남만</Chip>
 * <Chip disabled={isEmpty} …>마감 지남만</Chip>
 * <Chip selected onRemove={() => setLateOnly(false)} removeLabel="마감 지남만 지우기">마감 지남만</Chip>
 */
export function Chip({
  selected: isSelected = false,
  icon,
  count,
  disabled = false,
  className,
  children,
  onClick,
  onRemove,
  removeLabel,
  ...props
}: ChipProps) {
  const selected = isSelected && !disabled;

  if (onRemove) {
    return (
      <span
        className={cn(
          "inline-flex h-7 shrink-0 items-center gap-1 rounded-[var(--radius-full)] border border-[var(--border)] bg-[var(--surface)] pr-1.5 pl-2.5 text-xs whitespace-nowrap text-[var(--text)]",
          className,
        )}
      >
        <span className="max-w-60 truncate">{children}</span>
        <button
          type="button"
          aria-label={removeLabel}
          onClick={onRemove}
          className="kit-focus inline-flex cursor-pointer items-center justify-center rounded-[var(--radius-full)] p-0.5 text-[var(--t3)] hover:text-[var(--text)]"
        >
          <CloseIcon size={12} aria-hidden />
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-disabled={disabled || undefined}
      onClick={disabled ? undefined : onClick}
      className={cn(
        "kit-focus inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 text-sm whitespace-nowrap transition-colors",
        disabled && "pointer-events-none opacity-40",
        selected
          ? "border-[var(--chip-on-line)] bg-[var(--chip-on-bg)] font-semibold text-[var(--chip-on-fg)]"
          : "border-[var(--border)] bg-[var(--surface)] text-[var(--t2)] hover:border-[var(--border-2)] hover:text-[var(--text)]",
        className,
      )}
      {...props}
      tabIndex={disabled ? -1 : props.tabIndex}
    >
      {icon}
      {children}
      {count != null ? (
        <span
          className={cn(
            "text-xs tabular-nums",
            // 선택 바탕이 없어(라이트 transparent) 흰 글자는 안 보인다 → 칩 글자색을 따른다
            selected ? "text-[var(--chip-on-fg)]" : "text-[var(--bad)]",
          )}
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}

type TagProps = {
  children: ReactNode;
  /** 넘기면 × 버튼을 붙인다. 읽는 이름은 「{children} 태그 지우기」 */
  onRemove?: () => void;
  removeLabel?: string;
  className?: string;
};

/**
 * 태그 (보드 .tag). 24 · 좌우 8 · 둥근 끝 · 12 · --t2 · 테두리 --border · 바탕 --surface.
 *
 * @example
 * <Tag onRemove={() => remove(tag)} removeLabel={`${tag} 태그 지우기`}>{tag}</Tag>
 */
export function Tag({ children, onRemove, removeLabel, className }: TagProps) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-[var(--radius-full)] border border-[var(--border)] bg-[var(--surface)] text-xs whitespace-nowrap text-[var(--t2)]",
        onRemove ? "pr-1 pl-2" : "px-2",
        className,
      )}
    >
      {children}
      {onRemove ? (
        <button
          type="button"
          aria-label={removeLabel}
          onClick={onRemove}
          className="kit-focus inline-flex size-4 cursor-pointer items-center justify-center rounded-[var(--radius-full)] text-[var(--t3)] hover:bg-[var(--s3)] hover:text-[var(--text)]"
        >
          <CloseIcon size={12} aria-hidden />
        </button>
      ) : null}
    </span>
  );
}

type PickChipProps = {
  ref?: Ref<HTMLButtonElement>;
  /** 칸 이름. 고르기 전 글 · 읽는 이름 · 태블릿 · 모바일 툴팁 */
  label: string;
  /** 아이콘 14 */
  icon: ReactNode;
  /** 고른 값 글. 있으면 값 칩(--s3 · × 로 지움)으로 바뀐다 */
  valueLabel?: ReactNode;
  /** 값 앞 표시 (프로젝트 색 점) */
  valueLeading?: ReactNode;
  onClick: () => void;
  onClear?: () => void;
  isOpen?: boolean;
};

/**
 * 고르기 칸 칩 (태스크 빠른 추가 2줄 · 보드 QA-W-01 ① · CHANGES-1201 L-2). 28 · 테두리 · 아이콘 14 + 이름 12.
 * 값을 고르면 바탕 --s3 값 칩 + 오른쪽 × 12로 지운다. 태블릿 · 모바일은 고르기 전 아이콘만(이름은 툴팁 · 읽는 이름).
 *
 * @example
 * <PickChip label="마감일" icon={<Calendar size={14} />} valueLabel="12.05 (금)" onClick={open} onClear={clear} />
 */
export function PickChip({
  ref,
  label,
  icon,
  valueLabel,
  valueLeading,
  onClick,
  onClear,
  isOpen,
}: PickChipProps) {
  if (valueLabel != null) {
    return (
      <span className="inline-flex h-7 max-w-55 shrink-0 items-center rounded-[var(--radius-xs)] bg-[var(--s3)] text-xs text-[var(--text)]">
        <button
          ref={ref}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-label={`${label} 바꾸기`}
          onClick={onClick}
          className="kit-focus inline-flex h-full min-w-0 cursor-pointer items-center gap-1.5 rounded-[var(--radius-xs)] pl-2"
        >
          {valueLeading ?? <span className="flex shrink-0 text-[var(--t2)]">{icon}</span>}
          <span className="truncate">{valueLabel}</span>
        </button>
        <button
          type="button"
          aria-label={`${label} 지우기`}
          onClick={onClear}
          className="kit-focus inline-flex h-full cursor-pointer items-center rounded-[var(--radius-xs)] pr-1.5 pl-1 text-[var(--t3)] hover:text-[var(--text)]"
        >
          <CloseIcon size={12} aria-hidden />
        </button>
      </span>
    );
  }

  return (
    <button
      ref={ref}
      type="button"
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      aria-label={label}
      data-tip={label}
      onClick={onClick}
      className="kit-focus inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-[var(--radius-xs)] border border-[var(--border)] px-2 text-xs text-[var(--t2)] transition-colors hover:bg-[var(--s3)] hover:text-[var(--text)] max-lg:w-7 max-lg:justify-center max-lg:px-0"
    >
      <span className="flex shrink-0">{icon}</span>
      <span className="max-lg:hidden">{label}</span>
    </button>
  );
}
