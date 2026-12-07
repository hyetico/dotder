import { CheckIcon, MinusIcon } from "@/components/ui/icon";

import { cn } from "@/lib/cn";

type CheckboxProps = {
  checked: boolean;
  /** 일부만 골랐을 때 (−) */
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  /** 읽는 이름. 보이는 라벨이 감싸면 생략 */
  label?: string;
  /** 고칠 수 없을 때 (보류 · 완료 프로젝트의 태스크). 흐리게 · `aria-disabled` · 눌러도 바뀌지 않음 */
  disabled?: boolean;
  /** 막힌 까닭 툴팁 (`disabled`일 때만). 예: 「보류 중인 프로젝트에서는 고칠 수 없어요」 */
  disabledTip?: string;
  /**
   * 상태 체크 상자 (태스크 목록 · CHANGES-1201 L-1). 할 일 = 빈 상자(테두리 --state-todo) ·
   * 진행 중 = 왼쪽 반 채움(--state-doing) · 완료 = --state-done 채움 + ✓. 넘기면 `checked`보다 이 값이 모양을 정한다
   */
  state?: "todo" | "doing" | "done";
  /** 상자 크기: md 18(목록 · 다음에 할 일 · 목표 상세) · sm 14(일정 타임라인 줄 · CHANGES-1201 M-21) · lg 20(모바일 필터 시트 · Layout ② 「바텀시트」) */
  size?: "md" | "sm" | "lg";
  /** 상태 상자를 보여 주기만 한다 (누를 수 없음 · 줄 전체가 버튼일 때). `state`와 같이 쓴다 */
  readOnly?: boolean;
};

/**
 * 체크박스 (보드 .cb · Components 09). 18 상자 · 테두리 1.5 --cb-line · 모서리 4 · 고르면 --primary 채움.
 * 누르는 영역은 감싸는 라벨(웹 40 · 터치 44)이 맡는다.
 *
 * @example
 * <label className="flex items-center gap-2"><Checkbox checked={all} onChange={toggleAll} />전체 선택</label>
 * <Checkbox checked={false} onChange={toggle} disabled disabledTip="보류 중인 프로젝트에서는 고칠 수 없어요" />
 * <Checkbox state="doing" checked={false} onChange={toggleDone} label="‘API 응답 캐시 확인’ 완료" />
 */
export default function Checkbox({
  checked,
  indeterminate = false,
  onChange,
  label,
  disabled = false,
  disabledTip,
  state,
  size = "md",
  readOnly = false,
}: CheckboxProps) {
  const isOn = checked || indeterminate;

  if (state && readOnly) {
    return <StateBox state={state} size={size} />;
  }

  if (state) {
    return (
      <button
        type="button"
        role="checkbox"
        aria-checked={state === "done" ? true : state === "doing" ? "mixed" : false}
        aria-label={label}
        aria-disabled={disabled || undefined}
        data-tip={disabled ? disabledTip : undefined}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (!disabled) {
            onChange(!checked);
          }
        }}
        className={cn(
          "kit-focus group/cb -m-0.75 inline-flex size-6 shrink-0 items-center justify-center rounded-[var(--radius-xs)]",
          disabled ? "cursor-default opacity-40" : "cursor-pointer",
        )}
      >
        <StateBox state={state} size={size} />
      </button>
    );
  }

  return (
    // 누르는 영역 24 · 보이는 칸 18 (보드 S5 체크박스)
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? "mixed" : checked}
      aria-label={label}
      aria-disabled={disabled || undefined}
      data-tip={disabled ? disabledTip : undefined}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!disabled) {
          onChange(!checked);
        }
      }}
      className={cn(
        "kit-focus group/cb -m-0.75 inline-flex size-6 shrink-0 items-center justify-center rounded-[var(--radius-xs)]",
        disabled ? "cursor-default opacity-40" : "cursor-pointer",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "inline-flex items-center justify-center rounded-[var(--radius-kbd)]",
          boxSizeClassName[size],
          "border-[length:var(--line-dash)] transition-colors duration-150",
          isOn
            ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
            : cn(
                "border-[var(--cb-line)] bg-[var(--surface)]",
                !disabled && "group-hover/cb:border-[var(--input-line-h)]",
              ),
        )}
      >
        {indeterminate ? (
          <MinusIcon size={12} aria-hidden />
        ) : (
          <CheckIcon
            size={12}
            aria-hidden
            className={cn(
              "transition-[opacity,scale] duration-150 motion-reduce:duration-0",
              checked ? "scale-100 opacity-100" : "scale-50 opacity-0",
            )}
          />
        )}
      </span>
    </button>
  );
}

const boxSizeClassName = { sm: "size-3.5", md: "size-4.5", lg: "size-5" } as const;

/** 상태 상자 모양 (할 일 빈 상자 · 진행 중 왼쪽 반 · 완료 채움 + ✓). 18 / 14 / 20 */
function StateBox({
  state,
  size,
}: {
  state: "todo" | "doing" | "done";
  size: keyof typeof boxSizeClassName;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-kbd)] border-[length:var(--line-dash)] transition-colors duration-150",
        boxSizeClassName[size],
        state === "done"
          ? "border-[var(--state-done)] bg-[var(--state-done)] text-[var(--surface)]"
          : state === "doing"
            ? "border-[var(--state-doing)] bg-[var(--surface)]"
            : "border-[var(--state-todo)] bg-[var(--surface)]",
      )}
    >
      {state === "doing" ? (
        <span className="absolute inset-y-0 left-0 w-1/2 bg-[var(--state-doing)]" />
      ) : null}
      {state === "done" ? <CheckIcon size={12} aria-hidden /> : null}
    </span>
  );
}
