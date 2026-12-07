"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

import { ChevronUpIcon } from "@/components/ui/icon";
import { useLayer, usePresence } from "@/components/ui/useLayer";

import { cn } from "@/lib/cn";

type QuickAddSheetProps = {
  isOpen: boolean;
  onClose: () => void;
  /** 넣을 곳 이름. 위 줄 「○○에 추가」 (이름만 말줄임) */
  target: string;
  /** 안내 글 · 읽는 이름. 예: 「태스크 이름」 */
  placeholder: string;
  /** 메모처럼 여러 줄 (Enter는 줄바꿈 · 보내기는 ↑ 버튼) */
  isMultiline?: boolean;
  /** 이름 아래 칩 줄 (목표 · 마감일 · 우선순위 등). 없으면 ↑ 버튼만 */
  chips?: ReactNode;
  /** 쓴 글(앞뒤 공백 뺌)로 만든다. 보낸 뒤 글만 비우고 시트는 열린 채 */
  onSubmit: (text: string) => void;
};

/**
 * 모바일 빠른 추가 시트 (Guide ③-2 「드로어 어디서 열리나」 · 보드 04-m · 05-m). 떠 있는 [＋ ○○ 추가]를 누르면
 * 키보드 바로 위에 붙어 열린다: 위 줄 「○○에 추가」 12 · 입력 16 · 칩 줄 + 오른쪽 ↑ [추가] 36(글이 비면 흐림).
 * 보내면 글만 비우고 열린 채(토스트 없음 — 목록에 바로 보임). 바깥 · Esc로 닫는다.
 *
 * @example
 * <QuickAddSheet isOpen={open} onClose={close} target={project.name} placeholder="태스크 이름" chips={chips} onSubmit={add} />
 */
export default function QuickAddSheet({
  isOpen,
  onClose,
  target,
  placeholder,
  isMultiline = false,
  chips,
  onSubmit,
}: QuickAddSheetProps) {
  const panelRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [keyboard, setKeyboard] = useState(0);
  const { isPresent, isShown } = usePresence(isOpen);

  useLayer({ isOpen, onClose, panelRef, initialFocusRef: inputRef });

  // 키보드가 올라오면 그 높이만큼 시트를 올린다 (보이는 화면 아래 끝에 붙임)
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!isOpen || !viewport) {
      return;
    }
    const handleResize = () =>
      setKeyboard(Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop));
    handleResize();
    viewport.addEventListener("resize", handleResize);
    viewport.addEventListener("scroll", handleResize);
    return () => {
      viewport.removeEventListener("resize", handleResize);
      viewport.removeEventListener("scroll", handleResize);
    };
  }, [isOpen]);

  if (!isPresent || typeof document === "undefined") {
    return null;
  }

  const name = text.trim();
  const submit = () => {
    if (!name) {
      return;
    }
    onSubmit(name);
    setText("");
    inputRef.current?.focus();
  };
  const inputClassName =
    "kit-input w-full min-w-0 bg-transparent text-base outline-none placeholder:text-[var(--t3)]";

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
      <section
        ref={panelRef as RefObject<HTMLElement>}
        role="dialog"
        aria-modal="true"
        aria-label={`${target}에 추가`}
        style={{ bottom: keyboard }}
        className={cn(
          "absolute inset-x-0 flex flex-col gap-3 rounded-t-[var(--radius-sheet)] bg-[var(--surface)] px-4 pt-4 pb-3 text-[var(--text)] shadow-[var(--shadow-pop)] transition-transform duration-[180ms] ease-out motion-reduce:duration-0",
          isShown ? "translate-y-0" : "translate-y-full",
        )}
      >
        <p className="flex min-w-0 text-xs whitespace-nowrap text-[var(--t3)]">
          <span className="min-w-0 truncate">{target}</span>
          <span className="shrink-0">에 추가</span>
        </p>
        {isMultiline ? (
          <textarea
            ref={inputRef}
            value={text}
            rows={3}
            aria-label={placeholder}
            placeholder={placeholder}
            onChange={(event) => setText(event.target.value)}
            className={cn(inputClassName, "resize-none")}
          />
        ) : (
          <input
            ref={inputRef}
            value={text}
            maxLength={100}
            aria-label={placeholder}
            placeholder={placeholder}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submit();
              }
            }}
            className={cn(inputClassName, "h-6")}
          />
        )}
        <div className="flex items-center gap-1.5">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">{chips}</div>
          <button
            type="button"
            aria-label="추가"
            aria-disabled={name ? undefined : true}
            onClick={submit}
            className={cn(
              "kit-focus inline-flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-full)] bg-[var(--btn-primary)] text-[var(--btn-primary-fg)] transition-opacity",
              name ? "cursor-pointer" : "cursor-default opacity-40",
            )}
          >
            <ChevronUpIcon size={20} aria-hidden />
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
