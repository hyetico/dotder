"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";

import { useSlidingIndicator } from "@/components/ui/useSlidingIndicator";

import { cn } from "@/lib/cn";

export type SegmentedItem<T extends string> = {
  value: T;
  label: ReactNode;
  /** 오른쪽 숫자 (12 · --t3) */
  count?: number;
  /** 아이콘만 있는 칸이면 읽는 이름 */
  ariaLabel?: string;
  /** 이 칸만 못 고름 (40% · `aria-disabled` · ← →로 건너뜀). 예: 메인 프로젝트 수정의 「계획」 · 「보류」 */
  disabled?: boolean;
  /**
   * 못 고르는 까닭 툴팁 (`disabled`일 때). 넘기면 마우스 · 키보드 초점에 툴팁이 뜨고,
   * ← →가 이 칸에 멈춰 초점만 옮긴다(고르지는 않음) — CHANGES-1130 M
   */
  disabledTip?: string;
};

type SegmentedProps<T extends string> = {
  items: SegmentedItem<T>[];
  value: T;
  onChange: (value: T) => void;
  /** 묶음 읽는 이름. 예: "프로젝트 상태" */
  label: string;
  /** 칸을 같은 너비로 늘려 줄을 채운다 (보드 03-a 상태) */
  fill?: boolean;
  /** 못 누름 (데이터가 0개일 때 도구 줄). 40% · 칸마다 `aria-disabled` · Tab · ← →로 들어오지 않는다 */
  disabled?: boolean;
  className?: string;
};

const segmentOnClassName = "rounded-[var(--radius-xs)] bg-[var(--s3)]";

/**
 * 세그먼트 (CMP-Select 세그먼트). 바탕 없음 + 선 1 --border · 안쪽 1 · 높이 36 · 칸 32 · 좌우 12 · 모서리 8 / 6,
 * 고른 칸은 --s3 회색 + 600 · 그림자 없음(0.15초 동안 옮겨 감 · MSG-1207k A안). 라디오 묶음이라 Tab 한 번에 들어오고 ← →로 옮긴다.
 *
 * @example
 * <Segmented label="보기" value={view} onChange={setView} items={[{ value: "card", label: <LayoutGrid size={16} />, ariaLabel: "카드 보기" }]} />
 * <Segmented disabled={isEmpty} … />
 */
export default function Segmented<T extends string>({
  items,
  value,
  onChange,
  label,
  fill = false,
  disabled = false,
  className,
}: SegmentedProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (event: KeyboardEvent, index: number) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;

    if (!step || disabled) {
      return;
    }

    event.preventDefault();
    let next = (index + step + items.length) % items.length;
    // 못 고르는 칸은 건너뛴다. 까닭 툴팁이 있는 칸은 초점만 옮겨 툴팁을 읽게 한다
    for (
      let tries = 0;
      items[next].disabled && !items[next].disabledTip && tries < items.length;
      tries += 1
    ) {
      next = (next + step + items.length) % items.length;
    }
    if (!items[next].disabled) {
      onChange(items[next].value);
    }
    refs.current[next]?.focus();
  };

  const groupRef = useRef<HTMLDivElement>(null);
  const place = useSlidingIndicator(groupRef, '[aria-checked="true"]', value);

  return (
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      className={cn(
        disabled && "pointer-events-none opacity-40",
        "relative h-9 shrink-0 gap-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] p-px",
        fill ? "flex w-full" : "inline-flex",
        className,
      )}
    >
      {items.map((item, index) => {
        const isOn = item.value === value;

        return (
          <button
            key={item.value}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={isOn}
            aria-label={item.ariaLabel}
            aria-disabled={disabled || item.disabled || undefined}
            data-tip={item.disabled ? item.disabledTip : undefined}
            tabIndex={isOn && !disabled ? 0 : -1}
            onClick={disabled || item.disabled ? undefined : () => onChange(item.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "kit-focus relative z-10 inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-[var(--radius-xs)] text-sm whitespace-nowrap transition-colors",
              // 아이콘만 있는 칸은 32 × 32 (보드 01 보기 전환)
              item.ariaLabel ? "w-8" : "px-3",
              fill && "flex-1",
              item.disabled && "cursor-not-allowed opacity-40",
              // 잰 뒤에는 움직이는 바탕이 대신 그린다
              isOn
                ? cn("font-semibold text-[var(--text)]", !place && segmentOnClassName)
                : "text-[var(--t2)] hover:text-[var(--text)]",
            )}
          >
            {item.label}
            {item.count != null ? (
              <span className="text-xs font-normal text-[var(--t3)] tabular-nums">
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
      {place ? (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute top-px h-8 transition-[left,width] duration-150 ease-out motion-reduce:duration-0",
            segmentOnClassName,
          )}
          style={{ left: place.left, width: place.width }}
        />
      ) : null}
    </div>
  );
}
