"use client";

import { useRef, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

import Button from "@/components/ui/Button";
import { CloseIcon } from "@/components/ui/icon";
import { useLayer, usePresence } from "@/components/ui/useLayer";

import { cn } from "@/lib/cn";

type BottomSheetProps = {
  isOpen: boolean;
  onClose: () => void;
  /** 머리 제목 18 · 읽는 이름 */
  title: string;
  /** 머리 [초기화]. 넘기지 않으면 버튼이 없다 */
  onReset?: () => void;
  /** 바꾼 값이 없어 [초기화]를 흐리게 */
  isResetDisabled?: boolean;
  /** [초기화]를 머리 대신 바닥 주 버튼 왼쪽에 둔다 (보기 시트 · Guide ④ 「기기별」 · FX-M-04 ②) */
  isResetInFooter?: boolean;
  /** 맨 아래 주 버튼 글. 예: 「결과 9개 보기」. 누르면 닫힌다 */
  submitLabel?: string;
  children: ReactNode;
};

/**
 * 바텀시트 (태블릿 · 모바일 필터 · 보기 · CHANGES-1201 M-2). 화면 아래에 붙어 폭 가득 · 위 모서리 20.
 * 손잡이 36 × 4 · 머리(제목 18 · [초기화] · ✕) · 안은 웹 팝오버와 같은 내용 · 맨 아래 주 버튼 폭 가득.
 * 바깥은 --overlay로 어둡게, 바깥 누르기 · Esc로 닫는다.
 *
 * @example
 * <BottomSheet isOpen={open} onClose={close} title="필터" onReset={reset} submitLabel="결과 9개 보기">…</BottomSheet>
 */
export default function BottomSheet({
  isOpen,
  onClose,
  title,
  onReset,
  isResetDisabled = false,
  isResetInFooter = false,
  submitLabel,
  children,
}: BottomSheetProps) {
  const panelRef = useRef<HTMLElement>(null);
  const { isPresent, isShown } = usePresence(isOpen);

  useLayer({ isOpen, onClose, panelRef, initialFocusRef: panelRef });

  if (!isPresent || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div className="fixed inset-0 z-[var(--z-drawer)]">
      <div
        aria-hidden
        onClick={onClose}
        className={cn(
          "absolute inset-0 bg-[var(--overlay)] transition-opacity duration-150 motion-reduce:duration-0",
          isShown ? "opacity-100" : "opacity-0",
        )}
      />
      <aside
        ref={panelRef as RefObject<HTMLElement>}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(
          "absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-[var(--radius-sheet)] bg-[var(--surface)] text-[var(--text)] shadow-[var(--shadow-pop)] transition-transform duration-[180ms] ease-out outline-none motion-reduce:duration-0",
          isShown ? "translate-y-0" : "translate-y-full",
        )}
      >
        <span
          aria-hidden
          className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-[var(--radius-full)] bg-[var(--border-2)]"
        />
        <header className="flex h-13 shrink-0 items-center gap-1 pr-2 pl-4">
          <h2 className="min-w-0 flex-1 truncate text-lg font-semibold">{title}</h2>
          {onReset && !isResetInFooter ? (
            <Button variant="ghost" size="xs" disabled={isResetDisabled} onClick={onReset}>
              초기화
            </Button>
          ) : null}
          <Button variant="ghost" size="sm" iconOnly aria-label="닫기" onClick={onClose}>
            <CloseIcon size={18} aria-hidden />
          </Button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
          {children}
        </div>
        {submitLabel ? (
          <div className="flex shrink-0 gap-2 px-4 pt-2 pb-4">
            {onReset && isResetInFooter ? (
              <Button
                className="h-[var(--btn-h-sheet)]"
                disabled={isResetDisabled}
                onClick={onReset}
              >
                초기화
              </Button>
            ) : null}
            <Button variant="primary" className="h-[var(--btn-h-sheet)] flex-1" onClick={onClose}>
              {submitLabel}
            </Button>
          </div>
        ) : null}
      </aside>
    </div>,
    document.body,
  );
}
