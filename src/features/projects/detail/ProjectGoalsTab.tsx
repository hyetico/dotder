"use client";

import { useRef, useState } from "react";

import Button from "@/components/ui/Button";
import { DeleteConfirmDialog } from "@/components/ui/ConfirmDialog";
import DateField from "@/components/ui/DateField";
import EmptyState from "@/components/ui/EmptyState";
import {
  FilterLayer,
  ToolLayer,
  ViewPanel,
  ViewSelectRow,
  ViewSwitchRow,
  type FilterCategory,
  type FilterDraft,
} from "@/components/ui/FilterPanel";
import FloatingAddButton from "@/components/ui/FloatingAddButton";
import { CalendarIcon, GoalIcon, PlusIcon, TagIcon } from "@/components/ui/icon";
import {
  AppliedFilters,
  FilterButton,
  ViewButton,
  type AppliedFilter,
} from "@/components/ui/ListToolbar";
import QuickAddSheet from "@/components/ui/QuickAddSheet";
import Segmented from "@/components/ui/Segmented";
import { useToast } from "@/components/ui/Toast";

import { TOAST_TEXT } from "@/content/ui";
import GoalAddDrawer from "@/features/goals/drawers/GoalAddDrawer";
import GoalDetailDrawer from "@/features/goals/drawers/GoalDetailDrawer";
import { useGoalMutations } from "@/features/goals/hooks/useGoalMutations";
import {
  GOAL_SORT_LABEL,
  getGoalStats,
  selectGoals,
  type GoalSort,
  type GoalStatusFilter,
} from "@/features/goals/list/goalListModel";
import GoalRow from "@/features/goals/list/GoalRow";
import { getProjectAddLockTip, isProjectItemsLocked } from "@/features/projects/utils/projectUtils";

import type { Goal } from "@/features/goals/types/goal";
import type { Project } from "@/features/projects/types/project";
import type { Task } from "@/features/tasks/types/task";

type ProjectGoalsTabProps = {
  project: Project;
  goals: Goal[];
  tasks: Task[];
  today: string;
};

const SORT_OPTIONS = (["due", "name", "updated"] as GoalSort[]).map((sort) => ({
  value: sort,
  label: GOAL_SORT_LABEL[sort],
}));

/**
 * 상세 목표 탭 (보드 04 · 04-a ~ 04-e · T · M 04 · CHANGES-1201 M-1 · M-2).
 * 도구 줄: 왼쪽 상태 칩(전체 · 진행 중 · 계획 · 완료 + 숫자) · 오른쪽 [필터 n](태그 · 마감) · [보기](정렬 · 완료 항목 숨기기) · [+ 추가]
 * → 칩 줄 → 목표 줄(사이 8, 모양은 그대로 · M-4). 태블릿 · 모바일도 같은 도구 줄(아이콘 36 · 태블릿 팝오버 · 모바일 바텀시트, [+ 추가]는 헤더).
 */
export default function ProjectGoalsTab({ project, goals, tasks, today }: ProjectGoalsTabProps) {
  const toast = useToast();
  const filterRef = useRef<HTMLButtonElement>(null);
  const viewRef = useRef<HTMLButtonElement>(null);
  const [status, setStatus] = useState<GoalStatusFilter>("all");
  const [tags, setTags] = useState<string[]>([]);
  const [lateOnly, setLateOnly] = useState(false);
  const [sort, setSort] = useState<GoalSort>("due");
  const [hideDone, setHideDone] = useState(false);
  const [panel, setPanel] = useState<"filter" | "view" | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  // 지연 · 보류 프로젝트에는 새 목표를 막는다 (CHANGES-1130 B)
  const addLockTip = getProjectAddLockTip(project);
  const [openGoalId, setOpenGoalId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Goal | null>(null);
  const { addGoalAsync, updateGoalAsync, deleteGoalAsync, restoreGoalAsync } = useGoalMutations();
  // 모바일 떠 있는 [＋ 목표 추가] → 빠른 추가 시트 (Guide ①-2 · ③-2 · 보드 04-m)
  const [isQuickOpen, setIsQuickOpen] = useState(false);
  const [quickDue, setQuickDue] = useState("");
  const quickAdd = (title: string) =>
    addGoalAsync({
      projectId: project.id,
      teamId: project.teamId ?? null,
      title,
      description: "",
      status: "NOT_STARTED",
      color: project.color ?? null,
      icon: "layout",
      tags: [],
      startDate: "",
      endDate: quickDue,
      isDueLinked: false,
    })
      // 목록에 바로 보여 토스트는 띄우지 않는다 (Guide ⑤ 토스트 없음 · 실패만 알림)
      .catch((error: unknown) =>
        toast(error instanceof Error && error.message ? error.message : TOAST_TEXT.saveFailed),
      );

  const statsOf = (goal: Goal) => getGoalStats(goal, tasks, today, project.status, project.endDate);
  const count = (key: GoalStatusFilter) =>
    goals.filter((goal) => key === "all" || goal.status === key).length;
  const lateCount = goals.filter((goal) => statsOf(goal).lateDays != null).length;
  // 필터 조건으로 거르기 — 지금 목록과 모바일 시트의 [결과 n개 보기](적용 전 값)가 같이 쓴다
  const pick = (filter: { tags: string[]; lateOnly: boolean }) =>
    selectGoals(goals, { status, tags: filter.tags, sort })
      .filter((goal) => !filter.lateOnly || statsOf(goal).lateDays != null)
      .filter((goal) => !hideDone || goal.status !== "COMPLETED");
  const countWith = (draft: FilterDraft) =>
    pick({ tags: draft.tag ?? [], lateOnly: (draft.due ?? []).includes("late") }).length;
  const visible = pick({ tags, lateOnly });
  const openGoal = goals.find((goal) => goal.id === openGoalId) ?? null;
  const isFiltered = status !== "all" || tags.length > 0 || lateOnly;
  const isViewDefault = sort === "due" && !hideDone;
  // 이 프로젝트에 목표가 0개면 거를 것이 없다: 도구 줄을 못 누르게 하고 조건은 기본값으로 ([+ 추가]는 살아 있음)
  const isEmpty = goals.length === 0;
  if (isEmpty && (isFiltered || !isViewDefault || panel != null)) {
    setStatus("all");
    setTags([]);
    setLateOnly(false);
    setSort("due");
    setHideDone(false);
    setPanel(null);
  }

  // 필터 2단계 분류 (보드 04c): 태그 · 마감
  const allTags = [...new Set(goals.flatMap((goal) => goal.tags))];
  const categories: FilterCategory[] = [
    {
      key: "tag",
      label: "태그",
      icon: <TagIcon size={16} aria-hidden />,
      options: allTags.map((tag) => ({
        value: tag,
        label: tag,
        count: goals.filter((goal) => goal.tags.includes(tag)).length,
      })),
      selected: tags,
      onChange: setTags,
    },
    {
      key: "due",
      label: "마감",
      icon: <CalendarIcon size={16} aria-hidden />,
      // 마감 값은 지금 있는 「마감 지남」 하나 (나머지 값은 정할 것)
      options: [{ value: "late", label: "마감 지남", count: lateCount }],
      selected: lateOnly ? ["late"] : [],
      onChange: (values) => setLateOnly(values.includes("late")),
    },
  ];
  const applied: AppliedFilter[] = categories.flatMap((category) =>
    category.selected.map((value) => {
      const option = category.options.find((item) => item.value === value);
      return {
        key: `${category.key}-${value}`,
        label: `${category.label}: ${option?.label ?? value}`,
        name: `${category.label} ${option?.label ?? value}`,
        onRemove: () => category.onChange(category.selected.filter((item) => item !== value)),
      };
    }),
  );
  const resetCondition = () => {
    setTags([]);
    setLateOnly(false);
  };
  const resetView = () => {
    setSort("due");
    setHideDone(false);
  };

  const complete = async (goal: Goal) => {
    await updateGoalAsync({ ...goal, status: "COMPLETED", teamId: project.teamId });
    toast(TOAST_TEXT.goalCompleted, {
      undo: () => void updateGoalAsync({ ...goal, teamId: project.teamId }),
    });
  };

  const remove = async (goal: Goal) => {
    const removed = await deleteGoalAsync(goal.id);
    toast(TOAST_TEXT.deleted, { undo: () => void restoreGoalAsync(removed) });
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <Segmented
          label="목표 상태"
          value={status}
          onChange={setStatus}
          disabled={isEmpty}
          items={[
            { value: "all", label: "전체", count: count("all") },
            { value: "IN_PROGRESS", label: "진행 중", count: count("IN_PROGRESS") },
            { value: "NOT_STARTED", label: "계획", count: count("NOT_STARTED") },
            { value: "COMPLETED", label: "완료", count: count("COMPLETED") },
          ]}
        />
        <span className="flex-1" />
        <FilterButton
          ref={filterRef}
          count={applied.length}
          isOpen={panel === "filter"}
          disabled={isEmpty}
          onClick={() => setPanel(panel === "filter" ? null : "filter")}
        />
        <ViewButton
          ref={viewRef}
          isOpen={panel === "view"}
          disabled={isEmpty}
          onClick={() => setPanel(panel === "view" ? null : "view")}
        />
        <Button
          variant="primary"
          size="sm"
          className="max-lg:hidden"
          lockedTip={addLockTip}
          onClick={() => setIsAddOpen(true)}
        >
          <PlusIcon size={16} aria-hidden />
          추가
        </Button>
      </div>
      <AppliedFilters items={applied} onReset={resetCondition} />

      {visible.length === 0 ? (
        <EmptyState
          icon={<GoalIcon size={48} />}
          title={goals.length ? "조건에 맞는 목표가 없어요" : "아직 목표가 없어요"}
          // 데이터 없음은 제목만 (Guide 14 · CHANGES-1201 M-26)
          text={goals.length ? "필터를 바꿔 보세요." : undefined}
          actions={
            isFiltered ? (
              <Button
                onClick={() => {
                  setStatus("all");
                  resetCondition();
                }}
              >
                필터 초기화
              </Button>
            ) : (
              <Button variant="primary" lockedTip={addLockTip} onClick={() => setIsAddOpen(true)}>
                <PlusIcon size={16} aria-hidden />
                목표 추가
              </Button>
            )
          }
        />
      ) : (
        <ul className="flex flex-col lg:gap-2">
          {visible.map((goal) => (
            <GoalRow
              key={goal.id}
              goal={goal}
              stats={statsOf(goal)}
              onOpen={() => setOpenGoalId(goal.id)}
              isSelected={goal.id === openGoalId}
              onComplete={() => void complete(goal)}
              onDelete={() => setDeleteTarget(goal)}
              isLocked={isProjectItemsLocked(project)}
            />
          ))}
        </ul>
      )}

      <FilterLayer
        isOpen={panel === "filter"}
        onClose={() => setPanel(null)}
        anchorRef={filterRef}
        categories={categories}
        countWith={countWith}
      />
      <ToolLayer
        isOpen={panel === "view"}
        onClose={() => setPanel(null)}
        anchorRef={viewRef}
        title="보기"
        width={280}
        kind="view"
        resultCount={visible.length}
        onReset={resetView}
        isResetDisabled={isViewDefault}
      >
        <ViewPanel onReset={resetView} isDefault={isViewDefault}>
          <ViewSelectRow label="정렬" value={sort} onChange={setSort} options={SORT_OPTIONS} />
          <ViewSwitchRow label="완료 항목 숨기기" checked={hideDone} onChange={setHideDone} />
        </ViewPanel>
      </ToolLayer>

      {/* 모바일: 목록 아래 여백 88 (떠 있는 버튼에 마지막 줄이 가리지 않게 · Layout ①) */}
      <span aria-hidden className="block h-22 md:hidden" />
      <FloatingAddButton
        label="목표 추가"
        lockedTip={addLockTip}
        isHidden={isQuickOpen}
        onClick={() => setIsQuickOpen(true)}
      />
      <QuickAddSheet
        isOpen={isQuickOpen}
        onClose={() => {
          setIsQuickOpen(false);
          setQuickDue("");
        }}
        target={project.name}
        placeholder="목표 이름"
        chips={<DateField variant="chip" label="마감일" value={quickDue} onChange={setQuickDue} />}
        onSubmit={(title) => void quickAdd(title)}
      />
      <GoalAddDrawer
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        projectId={project.id}
      />
      <GoalDetailDrawer goal={openGoal} tasks={tasks} onClose={() => setOpenGoalId(null)} />
      <DeleteConfirmDialog
        target="목표"
        isOpen={deleteTarget != null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          const target = deleteTarget;
          setDeleteTarget(null);
          if (target) {
            void remove(target);
          }
        }}
      />
    </>
  );
}
