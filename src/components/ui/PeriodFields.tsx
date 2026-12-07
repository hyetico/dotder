import { getDayDelta } from "@/lib/date";

import type { ReactNode } from "react";

type PeriodFieldsProps = {
  /** 시작일 `YYYY-MM-DD` (총 일수 계산용). 비면 「총 n일」을 그리지 않는다 */
  startValue: string;
  /** 마감일 `YYYY-MM-DD` */
  endValue: string;
  /** 시작일 칸 (DateField 등) */
  start: ReactNode;
  /** 마감일 칸 */
  end: ReactNode;
  /** 시작일 칸 아래 작은 글. 예: 「진행 중으로 바꾼 날 (자동)」 */
  startHelp?: ReactNode;
  /** 마감일 칸 아래 작은 글. 예: 「87일 지났어요」 */
  endHelp?: ReactNode;
  /** 날짜가 하나라도 비었을 때 「기간」 줄 오른쪽 글 (없으면 비움) */
  emptyText?: ReactNode;
};

/**
 * 「기간」 묶음 (보드 05-b · 04-b · 03-a · CHANGES-1201 D). 위에 「기간」(14/500) + 오른쪽 「총 n일」(14 · 양 끝 포함 · 굵게 안 함),
 * 아래 두 칸: 작은 이름(12 · --t3) 시작일 / 마감일 · 사이 12.
 *
 * @example
 * <PeriodFields startValue={start} endValue={end} start={<DateField … />} end={<DateField … />} />
 */
export default function PeriodFields({
  startValue,
  endValue,
  start,
  end,
  startHelp,
  endHelp,
  emptyText,
}: PeriodFieldsProps) {
  const total = startValue && endValue ? getDayDelta(startValue, endValue) + 1 : null;

  return (
    <div role="group" aria-label="기간" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-[var(--text)]">기간</span>
        {total != null && total > 0 ? (
          <span className="text-sm tabular-nums">총 {total}일</span>
        ) : emptyText ? (
          <span className="text-xs text-[var(--t3)]">{emptyText}</span>
        ) : null}
      </div>
      <div className="grid grid-cols-2 items-start gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-xs text-[var(--t3)]">시작일</span>
          {start}
          {startHelp ? <span className="text-xs text-[var(--t3)]">{startHelp}</span> : null}
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-xs text-[var(--t3)]">마감일</span>
          {end}
          {endHelp ? <span className="text-xs">{endHelp}</span> : null}
        </div>
      </div>
    </div>
  );
}
