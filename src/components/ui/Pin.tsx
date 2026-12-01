import { cn } from "@/lib/cn";

/**
 * 메모 카드 위 압정 (보드 MU-W-P1 · PN-W-01 ① 「타일 압정」 · CHANGES-1201 L-3). 꾸밈이라 읽지 않는다.
 * 머리 16 × 16 대각 그라데이션 · 위 하이라이트 6 × 4 · 바늘 2 × 13 · 바닥 그림자 16 × 6 · 18도 기울임.
 *
 * 색은 지금 있는 토큰으로 그린다 (머리 --t2 → --primary · 바늘 --t3 · 그림자 --overlay).
 * 보드의 압정 전용 색(라이트 #4b5260 → #1d2026 · 다크 #e8eaed → #8b919a)은 토큰이 없어 정할 것.
 *
 * @example
 * <Pin className="absolute top-2 left-1/2 -translate-x-1/2" />
 */
export default function Pin({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("pointer-events-none inline-block h-6 w-6", className)}>
      <span className="relative block size-full rotate-[18deg]">
        {/* 바닥 그림자 */}
        <span className="absolute top-4.5 left-2 h-1.5 w-4 rounded-[var(--radius-full)] bg-[var(--overlay)] blur-xs" />
        {/* 바늘 */}
        <span className="absolute top-3.5 left-2.75 h-3.25 w-0.5 rounded-[var(--radius-full)] bg-[linear-gradient(var(--t3),var(--t4))]" />
        {/* 머리 */}
        <span className="absolute top-0 left-1 size-4 rounded-[var(--radius-xs)] bg-[linear-gradient(135deg,var(--t2),var(--primary))] shadow-[var(--shadow-soft)]" />
        {/* 하이라이트 */}
        <span className="absolute top-1 left-2 h-1 w-1.5 rounded-[var(--radius-full)] bg-[color-mix(in_srgb,var(--surface)_55%,transparent)]" />
      </span>
    </span>
  );
}
