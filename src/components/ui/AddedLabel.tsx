import { GoalIcon, TaskIcon } from "@/components/ui/icon";

import { cn } from "@/lib/cn";

type AddedLabelProps = {
  /** 무엇을 추가했나: 태스크 · 목표 */
  kind: "task" | "goal";
  /** 추가한 개수. 0이면 그리지 않는다 */
  count: number;
};

const KIND = {
  task: {
    name: "태스크",
    icon: TaskIcon,
    className: "bg-[var(--label-task-bg)] text-[var(--label-task-fg)]",
  },
  goal: {
    name: "목표",
    icon: GoalIcon,
    className: "bg-[var(--label-goal-bg)] text-[var(--label-goal-fg)]",
  },
} as const;

/**
 * 메모 카드의 「추가한 것」 라벨 (CHANGES-1201 B · 보드 PR-LW-11). 높이 24 · 알약 · 12/600 · 아이콘 14 ·
 * 툴팁 「이 메모로 추가한 태스크 n개」. 둘 다 있으면 태스크 → 목표 순서로 두 개.
 *
 * @example
 * <AddedLabel kind="task" count={2} />
 */
export default function AddedLabel({ kind, count }: AddedLabelProps) {
  if (count <= 0) {
    return null;
  }
  const { name, icon: Icon, className } = KIND[kind];

  return (
    <span
      data-tip={`이 메모로 추가한 ${name} ${count}개`}
      className={cn(
        "relative inline-flex h-6 shrink-0 items-center gap-1 rounded-full pr-2 pl-1.5 text-xs font-semibold whitespace-nowrap",
        className,
      )}
    >
      <Icon size={14} aria-hidden />
      {name} {count}
    </span>
  );
}
