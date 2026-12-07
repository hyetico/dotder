"use client";

import Link from "next/link";

import { useQueryClient } from "@tanstack/react-query";

import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Checkbox from "@/components/ui/Checkbox";
import { useToast } from "@/components/ui/Toast";
import { collapseClassName, useDelayedComplete } from "@/components/ui/useDelayedComplete";
import { useIsCompact } from "@/components/ui/useLayer";

import { TOAST_TEXT } from "@/content/ui";
import { historyWideText } from "@/features/projects/detail/projectHistoryModel";
import {
  formatMonthDot,
  getPastDueDays,
  getNextTasks,
  getTaskLateDays,
  makeDueFallbackLookup,
} from "@/features/projects/detail/projectOverviewModel";
import ProjectProgressCard from "@/features/projects/detail/ProjectProgressCard";
import ProjectScheduleCard from "@/features/projects/detail/ProjectScheduleCard";
import {
  getProjectEditLockTip,
  isProjectItemsLocked,
} from "@/features/projects/utils/projectUtils";
import { useTaskMutations } from "@/features/tasks/hooks/useTaskMutations";

import { cn } from "@/lib/cn";
import { projectQueryKeys } from "@/lib/queryKeys";

import type { Goal } from "@/features/goals/types/goal";
import type {
  ProjectDeadlineChange,
  ProjectListItem,
  ProjectStatus,
} from "@/features/projects/types/project";
import type { Task } from "@/features/tasks/types/task";
import type { ProjectHistoryEntry } from "@/lib/mock/projectHistory";

type ProjectOverviewProps = {
  project: ProjectListItem;
  goals: Goal[];
  tasks: Task[];
  deadlineChanges: ProjectDeadlineChange[];
  history: ProjectHistoryEntry[];
  lateDays: number | null;
  today: string;
  /** 「태스크 보기」 · 「기록 보기」 주소 */
  tabHref: (tab: "tasks" | "history") => string;
};

const cardClassName =
  "rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]";

/**
 * 상세 개요 탭 (보드 03 · T · M 03). 진행 → 일정 → [다음에 할 일 2 | 최근 기록 1] (웹),
 * 태블릿 · 모바일은 진행 → 일정 → 다음에 할 일(2개) → 최근 기록 (CHANGES-1201 M-26).
 */
export default function ProjectOverview({
  project,
  goals,
  tasks,
  deadlineChanges,
  history,
  lateDays,
  today,
  tabHref,
}: ProjectOverviewProps) {
  const lateTaskIds = new Set(
    tasks
      .filter(
        (task) =>
          getTaskLateDays(
            task,
            today,
            project.status,
            makeDueFallbackLookup([project], goals).task(task),
          ) != null,
      )
      .map((task) => task.id),
  );
  const pastDueDays = getPastDueDays(project, today);

  return (
    <>
      <ProjectProgressCard
        project={project}
        tasks={tasks}
        lateTaskIds={lateTaskIds}
        lateDays={lateDays}
        pastDueDays={pastDueDays}
      />
      <ProjectScheduleCard
        project={project}
        goals={goals}
        tasks={tasks}
        deadlineChanges={deadlineChanges}
        lateDays={lateDays}
        pastDueDays={pastDueDays}
        today={today}
        historyHref={tabHref("history")}
      />
      <div className="grid items-start gap-6 max-lg:gap-3 lg:grid-cols-[2fr_1fr]">
        <NextTasksCard
          projectId={project.id}
          projectStatus={project.status}
          projectEnd={project.endDate}
          tasks={tasks}
          goals={goals}
          today={today}
          href={tabHref("tasks")}
        />
        {history.length > 0 ? (
          <RecentRecordsCard entries={history} href={tabHref("history")} />
        ) : null}
      </div>
    </>
  );
}

function NextTasksCard({
  projectId,
  projectStatus,
  projectEnd,
  tasks,
  goals,
  today,
  href,
}: {
  projectId: number;
  projectStatus: ProjectStatus;
  /** 마감이 빈 태스크의 「지남」 판단에 쓸 프로젝트 마감 */
  projectEnd: string;
  tasks: Task[];
  goals: Goal[];
  today: string;
  href: string;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { updateTaskMutation } = useTaskMutations(projectId);
  const next = getNextTasks(tasks, 3);
  const goalName = (task: Task) => goals.find((goal) => goal.id === task.goalId)?.title;

  const complete = async (task: Task) => {
    await updateTaskMutation.mutateAsync({ ...task, status: "DONE" });
    // 진행률 · 지연 수는 프로젝트 쪽에서 다시 센다
    await queryClient.invalidateQueries({ queryKey: projectQueryKeys.all });
    toast(TOAST_TEXT.taskCompleted, {
      undo: () =>
        void updateTaskMutation
          .mutateAsync(task)
          .then(() => queryClient.invalidateQueries({ queryKey: projectQueryKeys.all })),
    });
  };

  return (
    <section
      aria-labelledby="project-next-title"
      className={cn(cardClassName, "p-5 max-lg:px-4 max-lg:py-2")}
    >
      <div className="flex items-center gap-2 max-lg:py-2">
        <h2
          id="project-next-title"
          className="text-lg font-semibold max-lg:text-sm max-lg:font-bold"
        >
          다음에 할 일
        </h2>
        <span className="text-xs text-[var(--t3)] max-lg:hidden">마감 지난 순</span>
        <span className="flex-1" />
        <Button href={href} variant="ghost" size="xs" className="max-lg:hidden">
          태스크 보기
        </Button>
      </div>
      {next.length === 0 ? (
        <p className="mt-2 text-xs text-[var(--t3)]">남은 태스크가 없어요</p>
      ) : (
        <ul className="mt-2 max-lg:mt-0">
          {next.map((task, index) => (
            <NextTaskRow
              key={task.id}
              task={task}
              goal={goalName(task)}
              late={getTaskLateDays(
                task,
                today,
                projectStatus,
                goals.find((goal) => goal.id === task.goalId)?.endDate || projectEnd,
              )}
              index={index}
              onComplete={() => void complete(task)}
              lockTip={getProjectEditLockTip({ status: projectStatus })}
              isLocked={isProjectItemsLocked({ status: projectStatus })}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * 최근 기록 카드. 웹은 오른쪽 1열 · 한 줄 32 (CHANGES-1201 M-22),
 * 태블릿 · 모바일은 다음에 할 일 아래 · 머리 40(제목 + 기록 보기 ghost xs) · 한 줄 48 링크 → 기록 탭 (M-26 · 보드 T · M 03)
 */
function RecentRecordsCard({ entries, href }: { entries: ProjectHistoryEntry[]; href: string }) {
  const isCompact = useIsCompact();

  return (
    <section
      aria-labelledby="project-records-title"
      className={cn(cardClassName, "flex flex-col gap-3 p-5 max-lg:gap-0 max-lg:px-4 max-lg:py-2")}
    >
      <div className="flex items-center gap-2 max-lg:min-h-10">
        <h3
          id="project-records-title"
          className="flex-1 text-base font-semibold max-lg:text-sm max-lg:font-bold"
        >
          최근 기록
        </h3>
        <Button href={href} variant="ghost" size="xs">
          기록 보기
        </Button>
      </div>
      {/* 한 줄 = 제목(왼쪽) + 날짜(오른쪽) · 사유는 기록 탭에서 (CHANGES-1201 M-22) */}
      <ul className="flex flex-col">
        {entries.slice(0, 3).map((entry) => {
          const { text, strong } = historyWideText(entry);
          const row = (
            <>
              <span className="min-w-0 flex-1 truncate">
                {text}
                {strong}
              </span>
              <span className="shrink-0 text-xs text-[var(--t3)] tabular-nums">
                {formatMonthDot(entry.at.slice(0, 10))}
              </span>
            </>
          );
          return (
            <li key={entry.id}>
              {isCompact ? (
                <Link
                  href={href}
                  className="kit-focus flex min-h-12 items-center gap-3 border-t border-[var(--divider)] text-sm"
                >
                  {row}
                </Link>
              ) : (
                <div className="flex min-h-8 items-center gap-3 text-sm">{row}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** 다음에 할 일 한 줄. 체크하면 1초 뒤 접히며 완료 (보드 S5) */
function NextTaskRow({
  task,
  goal,
  late,
  index,
  onComplete,
  isLocked,
  lockTip,
}: {
  task: Task;
  goal?: string;
  late: number | null;
  index: number;
  onComplete: () => void;
  /** 보류 · 완료 프로젝트 — 체크를 막는다 (상태표 ST-T-03) */
  isLocked: boolean;
  lockTip?: string;
}) {
  const { stage, start } = useDelayedComplete(onComplete);
  const looksDone = stage !== "idle";

  return (
    // 태블릿 · 모바일은 2개 (보드 T · M 03)
    <li className={cn(collapseClassName(stage), index > 1 && "max-lg:hidden")}>
      <div className="min-h-0 overflow-hidden">
        <div
          className={cn(
            "flex min-h-10 items-center gap-2.5 text-sm max-lg:min-h-12 max-lg:border-t max-lg:border-[var(--divider)]",
            index > 0 && "border-t border-[var(--divider)]",
          )}
        >
          {/* 상태 상자 18 (CHANGES-1201 M-21 · 목록과 같음) */}
          <Checkbox
            state={looksDone ? "done" : task.status === "IN_PROGRESS" ? "doing" : "todo"}
            checked={looksDone}
            onChange={start}
            label={`‘${task.title}’ 완료`}
            disabled={isLocked}
            disabledTip={lockTip}
          />
          <span
            className={cn(
              "min-w-0 flex-1 truncate transition-colors duration-150",
              looksDone && "text-[var(--t3)] line-through",
            )}
          >
            {task.title}
          </span>
          {goal ? (
            <span className="max-w-40 shrink-0 truncate text-xs text-[var(--t3)] max-lg:hidden">
              {goal}
            </span>
          ) : null}
          {late != null ? (
            <Badge tone="bad">{late}일 지남</Badge>
          ) : task.dueDate ? (
            <span className="shrink-0 text-xs text-[var(--t3)]">
              {formatMonthDot(task.dueDate)}
            </span>
          ) : null}
        </div>
      </div>
    </li>
  );
}
