"use client";

import Checkbox from "@/components/ui/Checkbox";

import { formatMonthDot } from "@/features/projects/detail/projectOverviewModel";

type DueLinkCheckProps = {
  /** 무엇의 마감에 맞추나: 목표를 고른 태스크는 목표, 나머지는 프로젝트 */
  target: "project" | "goal";
  /** 기준 마감 `YYYY-MM-DD` */
  targetEnd: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /**
   * 켰을 때 도움말을 보일지. 태스크만 문구가 정해져 있다(보드 DL-W-02 · 08) —
   * 목표 추가에서 켠 문구는 아직 없어서 넘기지 않는다
   */
  showLinkedHelp?: boolean;
};

const TARGET_LABEL = { project: "프로젝트", goal: "목표" } as const;

/**
 * 마감일 칸 아래 「프로젝트 마감일 연동」 · 「목표 마감일 연동」 체크 (CHANGES-1130 L · 보드 DL-W-01 ~ 08).
 * 끄면 기준 마감일까지만 고를 수 있다는 도움말, 켜면 같이 바뀐다는 도움말.
 */
export default function DueLinkCheck({
  target,
  targetEnd,
  checked,
  onChange,
  showLinkedHelp = true,
}: DueLinkCheckProps) {
  const name = `${TARGET_LABEL[target]} 마감일 연동`;
  const help = checked
    ? showLinkedHelp
      ? `${TARGET_LABEL[target]} 마감일이 바뀌면 이 태스크 마감도 같이 바뀌어요`
      : null
    : `켜지 않으면 ${TARGET_LABEL[target]} 마감일(${formatMonthDot(targetEnd)})까지만 고를 수 있어요`;

  return (
    // 라벨을 눌러도 체크가 바뀐다 (button은 label로 누를 수 있는 요소)
    <label className="-mt-2 flex cursor-pointer items-start gap-2 text-sm">
      <span className="inline-flex h-5 items-center">
        <Checkbox checked={checked} onChange={onChange} />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span>{name}</span>
        {help ? <span className="text-xs text-[var(--t3)]">{help}</span> : null}
      </span>
    </label>
  );
}
