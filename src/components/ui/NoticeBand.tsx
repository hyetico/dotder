import { cn } from "@/lib/cn";

import type { ReactNode } from "react";

type NoticeBandTone = "bad" | "warn" | "n";

type NoticeBandProps = {
  /** 색: 지연 빨강 · 보류 노랑 · 완료 회색 */
  tone: NoticeBandTone;
  /** 왼쪽 아이콘 (18, 완료 자물쇠는 14) */
  icon: ReactNode;
  /** 앞 굵은 문장. 예: 「마감일이 81일 지났어요.」 */
  title: string;
  /** 굵은 문장 뒤 설명 */
  children: ReactNode;
  /** 오른쪽 버튼 (secondary sm). 예: [마감일 변경] · [진행 재개] */
  action?: ReactNode;
};

// 테두리는 글자색 24% (docs/03 「Notice (안내 띠)」)
const toneClassName: Record<NoticeBandTone, string> = {
  bad: "border-[color-mix(in_srgb,var(--late)_24%,transparent)] bg-[var(--bad-bg)] text-[var(--late)]",
  warn: "border-[color-mix(in_srgb,var(--warn)_24%,transparent)] bg-[var(--warn-bg)] text-[var(--warn)]",
  n: "border-[color-mix(in_srgb,var(--n)_24%,transparent)] bg-[var(--n-bg)] text-[var(--n)]",
};

/**
 * 상세 맨 위 안내 띠 (보드 ST-W-01 · 05 · 07). 모서리 12 · 안쪽 12/12/12/16 · 사이 12 · 14/20, `role="status"`.
 *
 * @example
 * <NoticeBand tone="warn" icon={<CirclePause size={18} />} title="보류 중인 프로젝트예요." action={<Button size="sm">진행 재개</Button>}>
 *   새 목표 · 태스크 · 메모를 추가할 수 없어요.
 * </NoticeBand>
 */
export default function NoticeBand({ tone, icon, title, children, action }: NoticeBandProps) {
  return (
    <div
      role="status"
      className={cn(
        // 모바일: 글 아래 버튼을 폭 전체 40으로 (CHANGES-1201 M-20 · 보드 M 03 보류 · 지연)
        "flex items-center gap-3 rounded-[var(--radius-md)] border py-3 pr-3 pl-4 text-sm max-md:flex-col max-md:items-stretch max-md:gap-2.5 max-md:px-3.5",
        toneClassName[tone],
      )}
    >
      <span className="flex min-w-0 flex-1 items-center gap-3 max-md:items-start max-md:gap-2.5">
        <span aria-hidden className="inline-flex shrink-0 max-md:mt-px">
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <b className="font-semibold">{title}</b> {children}
        </span>
      </span>
      {action ? (
        <span className="flex shrink-0 max-md:[&>*]:h-10 max-md:[&>*]:flex-1">{action}</span>
      ) : null}
    </div>
  );
}
