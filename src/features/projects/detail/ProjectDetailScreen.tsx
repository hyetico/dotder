"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";

import { useQuery } from "@tanstack/react-query";

import { HeaderActions } from "@/components/shell/HeaderActions";
import { usePageMeta } from "@/components/shell/PageMeta";
import { useFavoriteProjectIds } from "@/components/shell/useFavoriteProjects";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { DeleteConfirmDialog } from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/ui/EmptyState";
import {
  CalendarIcon,
  CrownFilledIcon,
  EditIcon,
  GoalIcon,
  HistoryIcon,
  LockIcon,
  MemoIcon,
  OverviewIcon,
  PauseIcon,
  ProjectIcon,
  StarFilledIcon,
  StarIcon,
  TaskIcon,
  WarningIcon,
} from "@/components/ui/icon";
import NoticeBand from "@/components/ui/NoticeBand";
import PageTitle from "@/components/ui/PageTitle";
import Tabs from "@/components/ui/Tabs";

import { NOT_FOUND_TITLE, projectDeleteDetail } from "@/content/ui";
import { getGoals } from "@/features/goals/api/goals";
import { getMemos } from "@/features/memos/api/memos";
import {
  getProjectDeadlineChangeList,
  getProjectHistory,
  getProjectListItem,
} from "@/features/projects/api/projects";
import ProjectDeadlineDrawer from "@/features/projects/detail/ProjectDeadlineDrawer";
import ProjectDetailMenu from "@/features/projects/detail/ProjectDetailMenu";
import ProjectEditDrawer from "@/features/projects/detail/ProjectEditDrawer";
import ProjectGoalsTab from "@/features/projects/detail/ProjectGoalsTab";
import ProjectHistoryTab from "@/features/projects/detail/ProjectHistoryTab";
import ProjectMemosTab from "@/features/projects/detail/ProjectMemosTab";
import ProjectOverview from "@/features/projects/detail/ProjectOverview";
import { formatMonthDot } from "@/features/projects/detail/projectOverviewModel";
import ProjectTasksTab from "@/features/projects/detail/ProjectTasksTab";
import { useProjectMutations } from "@/features/projects/hooks/useProjectMutations";
import { ProjectStatusBadge, getLateDays } from "@/features/projects/list/ProjectCard";
import { useProjectActions } from "@/features/projects/list/useProjectActions";
import { getProjectEditLockTip, isShownAsMain } from "@/features/projects/utils/projectUtils";
import { getTasks } from "@/features/tasks/api/tasks";

import { useIsClient } from "@/hooks/useIsClient";
import { cn } from "@/lib/cn";
import { formatDate, toDateKey } from "@/lib/date";
import { projectColorVar } from "@/lib/projectPalette";
import { getProjectDetailPath } from "@/lib/projectRoutes";
import { recordRecentProjectId } from "@/lib/projectSwitcherPreferences";
import { goalQueryKeys, memoQueryKeys, projectQueryKeys, taskQueryKeys } from "@/lib/queryKeys";

export type ProjectDetailTab = "overview" | "goals" | "tasks" | "memos" | "history";

const DETAIL_TABS: ProjectDetailTab[] = ["overview", "goals", "tasks", "memos", "history"];

// 찾을 수 없음 화면은 목록 화면과 같은 여백 (ProjectListScreen · GoalsScreen)
const listPageClassName =
  "mx-auto w-full max-w-320 px-4 pt-6 pb-8 md:px-6 md:pt-8 lg:px-10 lg:pt-10 lg:pb-16";

/**
 * 프로젝트 상세 (REBUILD 3-3 · 보드 03 ~ 08 · T · M 03).
 * 웹: 본문 최대 1280 · 40/40/64 · 사이 24 (목록과 같은 틀 · 보드 03). 머리(색 점 · 메인 · 상태 · 지연 배지 → 이름 24/32 → 설명 + 더보기 →
 * 기간 · 최종 수정 · 태그) → 탭(아이콘 · 숫자) → 탭 내용. 헤더: 위치 「프로젝트 / 이름」 · 검색 · ☆ · [수정] · ⋯.
 * 태블릿 · 모바일: 헤더에 ← · 이름 · ☆ · ⋯, 본문은 배지 → 기간 · 태그 한 줄 → 탭 → 내용 (사이 12).
 * 탭은 주소 `?tab=`으로 고른다(프로토타입과 같음).
 */
export default function ProjectDetailScreen({ projectId }: { projectId: number }) {
  return (
    <div className="min-h-full bg-[var(--bg)]">
      <Suspense fallback={null}>
        <DetailBody projectId={projectId} />
      </Suspense>
    </div>
  );
}

function DetailBody({ projectId }: { projectId: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isClient = useIsClient();
  const rawTab = searchParams.get("tab") as ProjectDetailTab | null;
  const tab: ProjectDetailTab = rawTab && DETAIL_TABS.includes(rawTab) ? rawTab : "overview";
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeadlineOpen, setIsDeadlineOpen] = useState(false);
  const actions = useProjectActions();
  const { setProjectStatusAsync } = useProjectMutations();
  const favoriteIds = useFavoriteProjectIds();

  const { data: project, isLoading } = useQuery({
    queryKey: projectQueryKeys.detail(projectId),
    queryFn: () => getProjectListItem(projectId),
  });
  const { data: goals = [], dataUpdatedAt: goalsUpdatedAt } = useQuery({
    queryKey: goalQueryKeys.list(projectId),
    queryFn: () => getGoals(projectId),
  });
  const { data: tasks = [], dataUpdatedAt: tasksUpdatedAt } = useQuery({
    queryKey: taskQueryKeys.list(projectId),
    queryFn: () => getTasks(projectId),
  });
  const { data: memos = [] } = useQuery({ queryKey: memoQueryKeys.all, queryFn: getMemos });
  const { data: deadlineChanges = [] } = useQuery({
    queryKey: projectQueryKeys.deadlineChanges(projectId),
    queryFn: () => getProjectDeadlineChangeList(projectId),
  });
  // 목표 · 태스크를 고치면 기록도 다시 읽는다 (두 목록을 새로 읽은 시각을 키에 넣음)
  const { data: history = [] } = useQuery({
    queryKey: [...projectQueryKeys.history(projectId), goalsUpdatedAt, tasksUpdatedAt],
    queryFn: () => getProjectHistory(projectId),
  });

  // 없는 프로젝트면 위치가 「프로젝트 /」로 끝나지 않게 「찾을 수 없음」
  usePageMeta(project?.name ?? (isLoading ? "" : NOT_FOUND_TITLE), undefined, "/projects");

  // 연 프로젝트를 프로젝트 전환 「최근」에 넣는다 (없는 프로젝트는 넣지 않음)
  const openedId = project?.id;
  useEffect(() => {
    if (openedId != null) {
      recordRecentProjectId(openedId);
    }
  }, [openedId]);

  if (isLoading) {
    return null;
  }

  if (!project) {
    return (
      <div className={listPageClassName}>
        <EmptyState
          icon={<ProjectIcon size={48} />}
          title="프로젝트를 찾을 수 없어요"
          text="지워졌거나 주소가 바뀌었을 수 있어요."
          actions={
            <Button href="/projects" variant="primary">
              프로젝트 목록으로
            </Button>
          }
        />
      </div>
    );
  }

  const today = toDateKey(new Date());
  const lateDays = getLateDays(project);
  const isDone = project.status === "DONE";
  // 제목 위: 메인이면 왕관 14(프로젝트 색) + 글자만 「메인 프로젝트」 배지, 아니면 색 점 (CHANGES-1201 M-20)
  // 메인 표시는 진행 중 · 지연에만 (CHANGES-1201 M-25)
  const isMain = isShownAsMain(project);
  const mainMark = isMain ? (
    <>
      <span
        title="메인 프로젝트"
        className="inline-flex shrink-0"
        style={{ color: projectColorVar(project.color) }}
      >
        <CrownFilledIcon size={14} aria-hidden />
      </span>
      <Badge>메인 프로젝트</Badge>
    </>
  ) : (
    <span
      aria-hidden
      className="size-2.5 shrink-0 rounded-full"
      style={{ background: projectColorVar(project.color) }}
    />
  );
  const isFavorite = isClient && favoriteIds.includes(project.id);
  const tabHref = (key: ProjectDetailTab) =>
    key === "overview" ? pathname : `${pathname}?tab=${key}`;
  const counts: Partial<Record<ProjectDetailTab, number>> = {
    goals: goals.length,
    tasks: tasks.length,
    memos: memos.filter((memo) => memo.projectId === project.id).length,
  };
  const tabs = [
    { key: "overview", label: "개요", icon: <OverviewIcon /> },
    { key: "goals", label: "목표", icon: <GoalIcon /> },
    { key: "tasks", label: "태스크", icon: <TaskIcon /> },
    { key: "memos", label: "메모", icon: <MemoIcon /> },
    { key: "history", label: "기록", icon: <HistoryIcon /> },
  ].map((item) => ({
    ...item,
    href: tabHref(item.key as ProjectDetailTab),
    count: counts[item.key as ProjectDetailTab],
  }));

  const toggleFavorite = () => actions.toggleFavorite(project);
  const menuProps = {
    project,
    isFavorite,
    onToggleMain: () => void actions.toggleMain(project),
    onToggleFavorite: toggleFavorite,
    onDuplicate: () =>
      void actions.duplicate(project, (copy) => router.push(getProjectDetailPath(copy.id))),
    onChangeDeadline: () => setIsDeadlineOpen(true),
    onArchive: () => {
      void actions.archive(project);
      router.replace("/projects");
    },
    onDelete: () => setIsDeleteOpen(true),
  };
  const remove = () => {
    void actions.remove(project);
    router.replace("/projects");
  };
  // 꺼짐 = 선 · 켜짐 = 채움 (CMP-Icon)
  const starIcon = isFavorite ? (
    <StarFilledIcon size={18} aria-hidden className="text-[var(--star)]" />
  ) : (
    <StarIcon size={18} aria-hidden />
  );

  return (
    <div className="mx-auto flex w-full max-w-320 flex-col gap-3 px-4 pt-6 pb-8 md:px-6 md:pt-8 lg:gap-6 lg:px-10 lg:pt-10 lg:pb-16">
      <HeaderActions>
        <div className="flex items-center gap-2 max-lg:hidden">
          {/* 메인 프로젝트는 즐겨찾기에 넣지 않아서 ☆를 숨긴다 (CHANGES-1130 K · 보드 PR-L*-03) */}
          {project.isMain ? null : (
            <Button
              variant="secondary"
              size="sm"
              iconOnly
              aria-label="즐겨찾기"
              aria-pressed={isFavorite}
              onClick={toggleFavorite}
            >
              {starIcon}
            </Button>
          )}
          {/* 완료한 프로젝트는 읽기만 · 수정 버튼 없음 (보드 ST-W-07) */}
          {/* 보류는 흐림 + 툴팁 「보류 중인 프로젝트에서는 고칠 수 없어요」 (CHANGES-1201 M-19 · 보드 03 보류) */}
          {isDone ? null : (
            <Button
              variant="secondary"
              size="sm"
              lockedTip={getProjectEditLockTip(project)}
              onClick={() => setIsEditOpen(true)}
            >
              <EditIcon size={16} aria-hidden />
              수정
            </Button>
          )}
          <ProjectDetailMenu {...menuProps} variant="secondary" />
        </div>
        <div className="flex items-center lg:hidden">
          {/* 메인 프로젝트는 즐겨찾기에 넣지 않아서 ☆를 숨긴다 (CHANGES-1130 K · 보드 PR-L*-03) */}
          {project.isMain ? null : (
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label="즐겨찾기"
              aria-pressed={isFavorite}
              onClick={toggleFavorite}
            >
              {starIcon}
            </Button>
          )}
          <ProjectDetailMenu
            {...menuProps}
            variant="ghost"
            showEdit={!isDone}
            onEdit={() => setIsEditOpen(true)}
          />
        </div>
      </HeaderActions>

      {/* 웹 머리 (보드 03): 사이 8 */}
      <header className="flex flex-col gap-2 max-lg:hidden">
        <div className="flex items-center gap-2">
          {mainMark}
          <ProjectStatusBadge project={project} />
        </div>
        <PageTitle>{project.name}</PageTitle>
        {project.description ? <ProjectDescription text={project.description} /> : null}
        <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--t3)]">
          {project.startDate || project.endDate ? (
            <span className="inline-flex items-center gap-1.5">
              <CalendarIcon size={14} aria-hidden />
              {formatDate(project.startDate)} ~ {formatDate(project.endDate)}
            </span>
          ) : null}
          {project.updatedAt ? (
            <span>최종 수정 {formatDate(project.updatedAt.slice(0, 10))}</span>
          ) : null}
          {project.tags.length > 0 ? (
            <span className="flex flex-wrap items-center gap-1">
              {project.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex h-6 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--t2)]"
                >
                  {tag}
                </span>
              ))}
            </span>
          ) : null}
        </div>
      </header>

      {/* 태블릿 · 모바일 머리 (보드 T · M 03): 이름은 헤더에 */}
      <PageTitle className="sr-only lg:hidden">{project.name}</PageTitle>
      {/* 다른 탭에서는 배지 · 기간 줄 없이 탭부터 (보드 T · M 04) */}
      <div className={cn("flex flex-col gap-3 lg:hidden", tab !== "overview" && "hidden")}>
        <div className="flex items-center gap-1.5">
          {isMain ? mainMark : null}
          <ProjectStatusBadge project={project} />
        </div>
        <span className="text-xs text-[var(--t3)]">
          {[
            project.startDate || project.endDate
              ? `${formatDate(project.startDate)} ~ ${formatMonthDot(project.endDate)}`
              : null,
            ...project.tags,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </div>

      {/* 맨 위 안내 띠 (CHANGES-1130 B · 보드 ST-W-01 · 05): 보류 노랑 [진행 재개] · 지연 빨강 [마감일 변경] */}
      {project.status === "ON_HOLD" ? (
        <NoticeBand
          tone="warn"
          icon={<PauseIcon size={18} />}
          title="보류 중인 프로젝트예요."
          action={
            <Button
              size="sm"
              onClick={() =>
                void setProjectStatusAsync({ projectId: project.id, status: "IN_PROGRESS" })
              }
            >
              진행 재개
            </Button>
          }
        >
          목표 · 태스크 · 메모를 추가하거나 고칠 수 없어요.
        </NoticeBand>
      ) : isDone ? (
        <NoticeBand tone="n" icon={<LockIcon size={18} />} title="완료한 프로젝트예요.">
          보기만 할 수 있어요. 보관 · 복제 · 삭제는 ⋯ 메뉴에서 할 수 있어요.
        </NoticeBand>
      ) : lateDays != null ? (
        <NoticeBand
          tone="bad"
          icon={<WarningIcon size={18} />}
          title={`마감일이 ${lateDays}일 지났어요.`}
          action={
            <Button size="sm" onClick={() => setIsDeadlineOpen(true)}>
              마감일 변경
            </Button>
          }
        >
          지연된 프로젝트에는 새 목표 · 태스크 · 메모를 추가할 수 없어요. 남은 일을 끝내거나
          마감일을 바꿔 주세요.
        </NoticeBand>
      ) : null}

      <Tabs
        label="프로젝트 보기"
        value={tab}
        items={tabs}
        hideIconsBelowLg
        className="max-lg:-mx-4 max-lg:gap-5 max-lg:px-4"
      />

      {tab === "overview" ? (
        <ProjectOverview
          project={project}
          goals={goals}
          tasks={tasks}
          deadlineChanges={deadlineChanges}
          history={history}
          lateDays={lateDays}
          today={today}
          tabHref={tabHref}
        />
      ) : null}

      {tab === "goals" ? (
        <ProjectGoalsTab project={project} goals={goals} tasks={tasks} today={today} />
      ) : null}
      {tab === "tasks" ? (
        <ProjectTasksTab project={project} goals={goals} tasks={tasks} today={today} />
      ) : null}
      {tab === "memos" ? (
        <ProjectMemosTab
          project={project}
          memos={memos.filter((memo) => memo.projectId === project.id)}
        />
      ) : null}
      {tab === "history" ? <ProjectHistoryTab entries={history} /> : null}

      <ProjectEditDrawer
        project={project}
        goals={goals}
        tasks={tasks}
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        onDelete={remove}
      />
      <ProjectDeadlineDrawer
        project={project}
        goals={goals}
        tasks={tasks}
        isOpen={isDeadlineOpen}
        onClose={() => setIsDeadlineOpen(false)}
      />
      <DeleteConfirmDialog
        target="프로젝트"
        detail={projectDeleteDetail({
          goals: goals.length,
          tasks: tasks.length,
          memos: counts.memos ?? 0,
        })}
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={() => {
          setIsDeleteOpen(false);
          remove();
        }}
      />
    </div>
  );
}

/**
 * 상세 설명 (REBUILD 6 · DOC2 06). 3줄 이하면 전부 보이고, 넘으면 3줄 + 아래 줄 「더보기」(ghost xs) → 「접기」.
 */
function ProjectDescription({ text }: { text: string }) {
  const textRef = useRef<HTMLParagraphElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isLong, setIsLong] = useState(false);

  useLayoutEffect(() => {
    const element = textRef.current;
    if (!element) {
      return;
    }
    const measure = () => {
      // 접힌 상태에서만 잰다 (3줄을 넘는지)
      if (!isOpen) {
        setIsLong(element.scrollHeight > element.clientHeight + 1);
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [isOpen, text]);

  return (
    <div className="flex flex-col items-start gap-1">
      <p
        ref={textRef}
        className={cn(
          "text-sm [overflow-wrap:anywhere] text-[var(--t2)]",
          !isOpen && "line-clamp-3",
        )}
      >
        {text}
      </p>
      {isLong || isOpen ? (
        <Button
          variant="ghost"
          size="xs"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className="-ml-2"
        >
          {isOpen ? "접기" : "더보기"}
        </Button>
      ) : null}
    </div>
  );
}
