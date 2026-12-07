import { cn } from "@/lib/cn";

import type { HTMLAttributes, ReactNode, Ref } from "react";

type CardProps = HTMLAttributes<HTMLElement> & {
  /** 그릴 요소. 목록 안이면 li */
  as?: "div" | "li" | "article" | "section";
  /** 누를 수 있는 카드(목표 · 메모 · 태스크): 호버 때 그림자 한 단계(테두리 카드는 선 --border-2도) · 0.16초, 이동 없음 (DOC3 14) */
  interactive?: boolean;
  /** 고치는 중(메모 바로 고치기 · 보드 07-a): 선 --primary + 1 링 */
  selected?: boolean;
  /** 테두리 없이 옅은 그림자(다크는 1px 테두리 그림자) — 메모 카드 · 보드 카드 (CHANGES-1201 B · 보드 PR-LW-11) */
  elevated?: boolean;
  /**
   * 쓰는 카드(메모 쓰기 · 태스크 빠른 추가): 입력칸과 같은 선 — 호버 --input-line-h · 안에 커서가 있으면
   * --primary + 링 3px --input-ring (Components 08 · CHANGES-1201 K-5)
   */
  field?: boolean;
  ref?: Ref<HTMLElement>;
  children: ReactNode;
};

/**
 * 카드 (보드 .card). 선 --border · 모서리 12 · 바탕 --surface. 안쪽 여백은 쓰는 쪽이 준다.
 * 안의 z-index가 바깥으로 새지 않게 따로 쌓는다(isolate).
 *
 * @example
 * <Card as="li" interactive className="p-4">…</Card>
 * <Card as="li" elevated className="p-4">…</Card>
 */
export default function Card({
  as: Tag = "div",
  interactive = false,
  selected = false,
  elevated = false,
  field = false,
  className,
  children,
  ...props
}: CardProps) {
  return (
    <Tag
      className={cn(
        "relative isolate rounded-[var(--radius-md)] border bg-[var(--surface)]",
        selected
          ? "border-[var(--primary)] shadow-[0_0_0_1px_var(--primary)]"
          : elevated
            ? "border-transparent shadow-[var(--shadow-soft)]"
            : field
              ? "border-[var(--input-line)] transition-[border-color,box-shadow] duration-120 focus-within:border-[var(--primary)] focus-within:shadow-[0_0_0_3px_var(--input-ring)] hover:border-[var(--input-line-h)] focus-within:hover:border-[var(--primary)]"
              : "border-[var(--border)]",
        interactive &&
          !selected &&
          !elevated &&
          "transition-[box-shadow,border-color] duration-160 ease-out hover:border-[var(--border-2)] hover:shadow-[var(--shadow-card)] has-[:focus-visible]:shadow-[var(--shadow-card)]",
        // 테두리 없는 카드의 호버: 옅은 그림자 위에 카드 그림자 한 단계를 더 얹는다 (메모 카드 · CHANGES-1201 K-1)
        interactive &&
          !selected &&
          elevated &&
          "transition-[box-shadow] duration-160 ease-out hover:shadow-[var(--shadow-soft),var(--shadow-card-hover)] has-[:focus-visible]:shadow-[var(--shadow-soft),var(--shadow-card-hover)]",
        className,
      )}
      {...(props as HTMLAttributes<HTMLElement>)}
    >
      {children}
    </Tag>
  );
}
