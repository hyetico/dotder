"use client";

import { PlusIcon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/Toast";

import { cn } from "@/lib/cn";

type FloatingAddButtonProps = {
  /** 버튼 글. 예: 「태스크 추가」 */
  label: string;
  onClick: () => void;
  /** 막힌 까닭 (보류 · 지연 · 완료 프로젝트). 넘기면 흐림 40% · 누르면 이 글을 토스트로 알린다 */
  lockedTip?: string;
  /** 빠른 추가 시트가 열려 있으면 숨긴다 */
  isHidden?: boolean;
};

/**
 * 모바일 떠 있는 추가 버튼 (CMP-Button ⑤ · Layout ① 「모바일 떠 있는 추가 버튼」). 767 이하에서만 보인다.
 * primary · 높이 48 · 모서리 24 · 왼쪽 16 · 오른쪽 20 · 아이콘 20 + 글자 16 / 600 · 화면 오른쪽 16 · 아래 24 고정.
 * 헤더 위 · 드로어 아래. 쓰는 쪽 목록은 맨 아래 여백 88을 둔다 (마지막 줄이 가리지 않게).
 *
 * @example
 * <FloatingAddButton label="태스크 추가" lockedTip={addLockTip} isHidden={isQuickOpen} onClick={() => setIsQuickOpen(true)} />
 */
export default function FloatingAddButton({
  label,
  onClick,
  lockedTip,
  isHidden = false,
}: FloatingAddButtonProps) {
  const toast = useToast();

  if (isHidden) {
    return null;
  }

  return (
    <button
      type="button"
      aria-disabled={lockedTip ? true : undefined}
      onClick={lockedTip ? () => toast(lockedTip) : onClick}
      className={cn(
        "kit-focus fixed right-4 bottom-6 z-[var(--z-sidebar)] inline-flex h-12 cursor-pointer items-center gap-2 rounded-[var(--radius-full)] bg-[var(--btn-primary)] pr-5 pl-4 text-base font-semibold text-[var(--btn-primary-fg)] shadow-[var(--shadow-pop)] transition-[background-color,translate] duration-120 select-none active:translate-y-px md:hidden",
        lockedTip ? "opacity-40" : "hover:bg-[var(--btn-primary-h)]",
      )}
    >
      <PlusIcon size={20} aria-hidden />
      {label}
    </button>
  );
}
