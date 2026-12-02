import { cn } from "@/lib/cn";

import type { ReactNode } from "react";

type EmptyStateProps = {
  /** 종류 아이콘. dashed는 56 · --t2 · 선 1.5로 맞춘다 (넘기는 크기와 상관없음) */
  icon: ReactNode;
  title: string;
  text?: ReactNode;
  /** 아래 버튼들 (사이 8 · 보통 primary md) */
  actions?: ReactNode;
  /**
   * card: 판 안 흰 카드 (태스크 목록 결과 없음 · CHANGES-1201 L-1 · 보드 TL-W-J).
   * --surface · 그림자 · 아이콘 상자 없이 아이콘 32 · 제목 18
   */
  variant?: "dashed" | "card";
  className?: string;
};

/**
 * 빈 상태 (보드 PR-L?-010 · 040 · 090 · CHANGES-1201 M-26). 점선 테두리 --border · 모서리 16 · 안쪽 56/24 · 사이 12,
 * 종류 아이콘 56(--t2 · 상자 없음) · 제목 16/24 · 버튼 줄은 제목 아래 20. 데이터 없음은 설명 없이 제목만 (Guide 14).
 *
 * @example
 * <EmptyState icon={<Folder />} title="아직 프로젝트가 없어요" actions={<Button variant="primary">프로젝트 추가</Button>} />
 */
export default function EmptyState({
  icon,
  title,
  text,
  actions,
  variant = "dashed",
  className,
}: EmptyStateProps) {
  if (variant === "card") {
    return (
      <div
        className={cn(
          "flex flex-col items-center gap-2 rounded-[var(--radius-md)] bg-[var(--surface)] px-4 py-14 text-center shadow-[var(--shadow-soft)]",
          className,
        )}
      >
        <span aria-hidden className="mb-1 inline-flex text-[var(--t3)]">
          {icon}
        </span>
        <strong className="text-lg font-semibold text-[var(--text)]">{title}</strong>
        {text ? <span className="text-sm text-[var(--t2)]">{text}</span> : null}
        {actions ? <div className="mt-2 flex gap-2">{actions}</div> : null}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-[var(--radius-lg)] border-[length:var(--line-dash)] border-dashed border-[var(--border)] px-6 py-14 text-center",
        className,
      )}
    >
      {/* 종류 아이콘 56 · --t2 · 선 1.5, 상자 없음 (CHANGES-1201 M-26 · 보드 PR-L?-010 등) */}
      <span
        aria-hidden
        className="inline-flex text-[var(--t2)] [&_svg]:size-14 [&_svg]:stroke-[1.5]"
      >
        {icon}
      </span>
      <strong className="text-base font-semibold text-[var(--text)]">{title}</strong>
      {text ? <span className="text-xs text-[var(--t2)]">{text}</span> : null}
      {actions ? <div className="mt-2 flex gap-2">{actions}</div> : null}
    </div>
  );
}
