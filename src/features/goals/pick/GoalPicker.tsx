"use client";

import { useRef, useState } from "react";

import { ChevronDownIcon, GoalIcon } from "@/components/ui/icon";
import { MenuHeader, MenuSeparator, PickRow } from "@/components/ui/Menu";
import Popover from "@/components/ui/Popover";
import SearchField from "@/components/ui/SearchField";

import { formatMonthDot } from "@/features/projects/detail/projectOverviewModel";

import { cn } from "@/lib/cn";

import type { Goal } from "@/features/goals/types/goal";

type GoalPickerProps = {
  goals: Goal[];
  /** 고른 목표 id. null은 「목표 없음」 */
  value: number | null;
  onChange: (goalId: number | null) => void;
  /** field: 입력칸 모양 (보드 05-a · DL-W-07) · row: 상세 드로어 속성 줄 (보드 05-b) */
  variant?: "field" | "row";
  /** 고를 수 없음 (프로젝트를 먼저 골라야 할 때 · 보드 DL-W-03) */
  disabled?: boolean;
};

/** 목표 마감 글: 「~ 12.20」 · 「마감 없음」 (보드 DL-W-07) */
const dueText = (goal: Goal) => (goal.endDate ? `~ ${formatMonthDot(goal.endDate)}` : "마감 없음");

/**
 * 목표 고르기 (프로토타입 taskForm data-gsel).
 *
 * field(태스크 추가 · 보드 DL-W-07): 칸 아래 320 목록(모바일 시트) — 「목표 검색」 → 「이 프로젝트의 목표」
 * (선택 안 함 · 진행 중 · 계획 목표, 오른쪽에 마감) → 「완료한 목표」(고를 수 있음 + 안내 한 줄).
 * 검색은 세 묶음 모두 이름으로 거르고, 없으면 「찾는 목표가 없어요」.
 * row(상세 드로어): 칸 폭 목록에서 목표 · 「목표 없음」.
 */
export default function GoalPicker({
  goals,
  value,
  onChange,
  variant = "field",
  disabled = false,
}: GoalPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const buttonRef = useRef<HTMLButtonElement>(null);
  const current = goals.find((goal) => goal.id === value) ?? null;
  const isField = variant === "field";
  // 태스크 추가 칸은 「선택 안 함」 (보드 DL-W-01 · 07)
  const emptyLabel = isField ? "선택 안 함" : "목표 없음";
  const pick = (goalId: number | null) => {
    onChange(goalId);
    setIsOpen(false);
    setQuery("");
  };

  const keyword = query.trim().toLowerCase();
  const matches = (goal: Goal) => !keyword || goal.title.toLowerCase().includes(keyword);
  const active = goals.filter((goal) => goal.status !== "COMPLETED" && matches(goal));
  const done = goals.filter((goal) => goal.status === "COMPLETED" && matches(goal));
  // 「선택 안 함」은 목표가 아니라서 검색 중에는 뺀다
  const showEmptyRow = !keyword;
  const hasNoResult = Boolean(keyword) && active.length === 0 && done.length === 0;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        disabled={disabled}
        aria-label={`목표 ${current?.title ?? emptyLabel}`}
        onClick={() => setIsOpen((open) => !open)}
        className={cn(
          "kit-focus flex w-full min-w-0 cursor-pointer items-center gap-2 text-left text-sm",
          isField
            ? "h-10 rounded-[var(--radius-sm)] border border-[var(--input-line)] bg-[var(--surface)] px-3 hover:border-[var(--input-line-h)] disabled:cursor-not-allowed disabled:bg-[var(--s2)] disabled:hover:border-[var(--input-line)] max-lg:h-12"
            : "-ml-2.5 min-h-9 rounded-[var(--radius-sm)] px-2.5 hover:bg-[var(--s3)]",
        )}
      >
        {/* 앞자리 16: 목표는 과녁 아이콘 (CHANGES-1201 M-9 · Components Select 앞자리) */}
        <GoalIcon size={16} aria-hidden className="shrink-0 text-[var(--t3)]" />
        <span
          className={cn("min-w-0 truncate", isField && "flex-1", !current && "text-[var(--t3)]")}
        >
          {current?.title ?? emptyLabel}
        </span>
        <ChevronDownIcon size={16} aria-hidden className="shrink-0 text-[var(--t3)]" />
      </button>
      <Popover
        isOpen={isOpen}
        onClose={() => {
          setIsOpen(false);
          setQuery("");
        }}
        anchorRef={buttonRef}
        title="목표"
        width={isField ? 320 : 220}
        role="listbox"
      >
        {isField ? (
          <div className="flex flex-col">
            <div className="pb-1">
              <SearchField
                size="sm"
                value={query}
                onChange={setQuery}
                placeholder="목표 검색"
                ariaLabel="목표 검색"
              />
            </div>
            <div className="flex max-h-80 flex-col overflow-y-auto [&>*]:shrink-0">
              {hasNoResult ? (
                <p className="px-2 py-3 text-sm text-[var(--t3)]">찾는 목표가 없어요</p>
              ) : (
                <>
                  <MenuHeader>이 프로젝트의 목표</MenuHeader>
                  {showEmptyRow ? (
                    <PickRow selected={value == null} onSelect={() => pick(null)}>
                      <span className="text-[var(--t3)]">{emptyLabel}</span>
                    </PickRow>
                  ) : null}
                  {active.map((goal) => (
                    <PickRow
                      key={goal.id}
                      selected={goal.id === value}
                      onSelect={() => pick(goal.id)}
                      trailing={dueText(goal)}
                    >
                      {goal.title}
                    </PickRow>
                  ))}
                  {done.length ? (
                    <>
                      <MenuHeader>완료한 목표</MenuHeader>
                      {done.map((goal) => (
                        <PickRow
                          key={goal.id}
                          selected={goal.id === value}
                          onSelect={() => pick(goal.id)}
                          trailing={`완료 · ${dueText(goal)}`}
                        >
                          {goal.title}
                        </PickRow>
                      ))}
                      <p className="px-2.5 pt-1.5 pb-1 text-xs text-[var(--t3)]">
                        완료한 목표를 고르면 목표가 다시 진행 중이 돼요
                      </p>
                    </>
                  ) : null}
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="flex max-h-80 flex-col overflow-y-auto [&>*]:shrink-0">
            {goals.map((goal) => (
              <PickRow key={goal.id} selected={goal.id === value} onSelect={() => pick(goal.id)}>
                {goal.title}
              </PickRow>
            ))}
            {goals.length ? <MenuSeparator /> : null}
            <PickRow selected={value == null} onSelect={() => pick(null)}>
              목표 없음
            </PickRow>
          </div>
        )}
      </Popover>
    </>
  );
}
