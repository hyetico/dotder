"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";

import { useQuery } from "@tanstack/react-query";

import { useFavoriteProjectIds } from "@/components/shell/useFavoriteProjects";
import Button from "@/components/ui/Button";
import {
  CloseIcon,
  CrownIcon,
  PlusIcon,
  ProjectIcon,
  StarIcon,
  CrownFilledIcon,
  StarFilledIcon,
} from "@/components/ui/icon";
import { MenuHeader, MenuSeparator } from "@/components/ui/Menu";
import Modal from "@/components/ui/Modal";
import Popover from "@/components/ui/Popover";
import SearchField from "@/components/ui/SearchField";
import { useIsCompact } from "@/components/ui/useLayer";

import { getArchivedProjectListItems, getProjects } from "@/features/projects/api/projects";
import { useProjectMutations } from "@/features/projects/hooks/useProjectMutations";
import {
  canBeMainProject,
  MAIN_ONLY_IN_PROGRESS_TIP,
} from "@/features/projects/utils/projectUtils";

import { cn } from "@/lib/cn";
import { formatRelativeTime } from "@/lib/date";
import { projectColorVar } from "@/lib/projectPalette";
import { getNewProjectPath, getProjectDetailPath } from "@/lib/projectRoutes";
import {
  MAX_FAVORITES,
  getRecentProjectEntries,
  recordRecentProjectId,
  toggleFavoriteProjectId,
} from "@/lib/projectSwitcherPreferences";
import { projectQueryKeys } from "@/lib/queryKeys";

import type { Project } from "@/features/projects/types/project";

type ProjectSwitcherProps = {
  isOpen: boolean;
  onClose: () => void;
  /** 웹 팝오버를 붙일 기준 (사이드바 메인 카드 묶음 · 그 위 8에 뜬다) */
  anchorRef: RefObject<HTMLElement | null>;
  /** 줄(이름) · 「새 프로젝트」 · 「모든 프로젝트 보기」로 이동할 때. 태블릿 · 모바일은 ☰ 드로어까지 닫는다 */
  onNavigate?: () => void;
};

/** 최근 줄 최대 개수. 다 비었을 때 대신 보이는 최근 수정 목록도 같은 수 */
const RECENT_LIMIT = 3;

// 보드 01-b .mi: 40(모바일 시트 48) · 좌우 8 · 사이 8 · 호버 --s3
const rowBaseClassName =
  "flex min-h-10 w-full min-w-0 cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] px-2 text-left text-sm text-[var(--text)] ring-[var(--primary)] ring-inset outline-none hover:bg-[var(--s3)] max-md:min-h-12";
// 줄 자체가 버튼 · 링크 (「새 프로젝트」 · 「모든 프로젝트 보기」). 초점 표시는 안쪽 테두리 + 면 (팝오버 가장자리에 잘리지 않게)
const rowClassName = `${rowBaseClassName} focus-visible:bg-[var(--s3)] focus-visible:ring-2`;
// 프로젝트 줄 (보드 CC-W): 왕관 버튼 28 · 사이 6. 안의 이름 버튼이 초점을 받으면 줄 전체를 같은 모양으로
const projectRowClassName = `${rowBaseClassName} gap-1.5 has-[>[data-switcher-row]:focus-visible]:bg-[var(--s3)] has-[>[data-switcher-row]:focus-visible]:ring-2`;

// 초점이 목록 줄에 있을 때 마우스를 올린 줄로 초점을 옮긴다 (강조는 늘 한 줄)
const followPointer = (target: HTMLElement | null) => {
  if (target && document.activeElement?.closest("[data-switcher-row]")) {
    target.focus();
  }
};

/** 팝오버 제목 · 읽는 이름 (태블릿 팝업 · 모바일 시트 제목도 같음) */
const SWITCHER_TITLE = "프로젝트 전환";
/** 모든 기기 제목 아래 안내 한 줄 (CHANGES-2026-12-07 4) */
const SWITCHER_GUIDE = "왕관을 누르면 메인으로 지정돼요";

/**
 * 프로젝트 전환 팝오버 (보드 CC-W-01 ~ 04 · 01-b · 01-c). 320 · 제목 · 설명 → 검색 → 메인 · 즐겨찾기 n/3 ·
 * 최근(3, 메인 · 즐겨찾기는 뺌) → 「새 프로젝트」 · 「모든 프로젝트 보기」. 줄(이름)을 누르면 그 프로젝트 상세로 가고 닫힌다.
 * 줄 왼쪽 왕관(프로젝트 색)으로 메인을 지정 · 해제한다 (창은 열린 채). 검색하면 「검색 결과 N」과 맞는 글자를 굵게 보인다.
 * 줄 오른쪽 별로 즐겨찾기를 넣고 뺀다(3개까지). 모바일은 아래 시트.
 */
export default function ProjectSwitcher({
  isOpen,
  onClose,
  anchorRef,
  onNavigate,
}: ProjectSwitcherProps) {
  const router = useRouter();
  // 웹(≥1024): ⇅ 위 팝오버 320 · 태블릿: 가운데 팝업 480 · 모바일: 바텀 시트 (CHANGES-2026-12-07 4 · Layout ② 모달 표)
  const isCompact = useIsCompact();
  const [query, setQuery] = useState("");
  const favoriteIds = useFavoriteProjectIds();
  const { setMainProjectAsync } = useProjectMutations();
  // 왕관을 누른 뒤 그 줄이 다른 칸(메인 ↔ 최근)으로 옮겨 가도 초점을 그 왕관에 둔다
  const listRef = useRef<HTMLDivElement>(null);
  const pendingFocusId = useRef<number | null>(null);
  const { data: archived = [] } = useQuery({
    queryKey: projectQueryKeys.archived,
    queryFn: getArchivedProjectListItems,
    enabled: isOpen && query.trim() !== "",
  });
  const { data: projects = [], isLoading } = useQuery({
    queryKey: projectQueryKeys.all,
    queryFn: getProjects,
  });

  useEffect(() => {
    const id = pendingFocusId.current;

    if (id == null) {
      return;
    }
    const crown = listRef.current?.querySelector<HTMLElement>(`[data-crown="${id}"]`);

    if (crown) {
      pendingFocusId.current = null;
      if (crown !== document.activeElement) {
        crown.focus();
      }
    }
  }, [projects]);

  const byId = useMemo(() => new Map(projects.map((project) => [project.id, project])), [projects]);
  const keyword = query.trim().toLowerCase();

  // ↑ · ↓: 검색칸과 줄 사이를 옮긴다 (별 버튼에 있으면 그 줄에서 센다). Tab은 Popover가 맡는다
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const list = event.currentTarget;
    const active = document.activeElement;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const items = [
        list.querySelector<HTMLElement>("input"),
        ...list.querySelectorAll<HTMLElement>("[data-switcher-row]"),
      ].filter((item): item is HTMLElement => item != null);
      const index = items.findIndex(
        (item) =>
          item === active || (item.parentElement !== list && item.parentElement?.contains(active)),
      );
      const step = event.key === "ArrowDown" ? 1 : -1;
      event.preventDefault();
      items[index < 0 ? 0 : Math.max(0, Math.min(items.length - 1, index + step))]?.focus();
    }
  };

  const go = (href: string) => {
    onClose();
    onNavigate?.();
    setQuery("");
    router.push(href);
  };

  // 메인 지정 · 해제. 메인에서 내려온 프로젝트는 「최근」 맨 위로 (보드 CC-W-03 · 04)
  const toggleMain = (project: Project) => {
    pendingFocusId.current = project.id;
    const previous = projects.find((item) => item.isMain);

    if (previous) {
      recordRecentProjectId(previous.id);
    }
    void setMainProjectAsync({ projectId: project.id, isMain: !project.isMain });
  };

  const row = (project: Project, aside?: ReactNode, wrap = false) => {
    const isFavorite = favoriteIds.includes(project.id);
    const canFavorite = isFavorite || favoriteIds.length < MAX_FAVORITES;

    return (
      <div
        key={project.id}
        className={cn(
          projectRowClassName,
          "pr-1",
          project.isMain && "bg-[var(--s3)]",
          wrap && "items-start py-2",
        )}
        onMouseEnter={(event) =>
          followPointer(event.currentTarget.querySelector<HTMLElement>("[data-switcher-row]"))
        }
      >
        {/* 호버 · 초점: 아이콘 버튼 공통 — 바탕 한 단계(--nav-hover) + 툴팁. 왕관 모양 · 색은 그대로 (Guide ② 「👑 호버 · 초점」 · VS-W-41) */}
        <Button
          variant="ghostNav"
          size="xs"
          iconOnly
          data-crown={project.id}
          aria-pressed={project.isMain}
          // 이름표는 조사 없이 · aria-label은 「이름표: 대상」 (docs/03 17-1)
          aria-label={`${project.isMain ? "메인 해제" : "메인 지정"}: ${project.name}`}
          tip={project.isMain ? "메인 해제" : "메인 지정"}
          tipSide="bottom"
          // 계획 · 보류 · 완료 · 보관은 메인이 될 수 없다 (CHANGES-1130 E · 보드 CC-W-01 「QA 자동화 구축」)
          lockedTip={
            project.isMain || canBeMainProject(project) ? undefined : MAIN_ONLY_IN_PROGRESS_TIP
          }
          onClick={() => toggleMain(project)}
          className={cn("group -ml-1.5 shrink-0", wrap && "-my-1")}
        >
          {project.isMain ? (
            <CrownFilledIcon
              size={16}
              aria-hidden
              style={{ color: projectColorVar(project.color) }}
            />
          ) : (
            <CrownIcon size={16} aria-hidden style={{ color: projectColorVar(project.color) }} />
          )}
        </Button>
        <button
          type="button"
          data-switcher-row
          onClick={() => go(getProjectDetailPath(project.id))}
          className={cn(
            "flex min-w-0 flex-1 cursor-pointer gap-2 text-left outline-none",
            wrap ? "items-start" : "items-center",
          )}
        >
          <span
            className={cn(
              "min-w-0 flex-1",
              wrap ? "[overflow-wrap:anywhere] break-keep" : "truncate",
            )}
          >
            {highlight(project.name, keyword)}
          </span>
          {aside ? <span className="shrink-0 text-xs text-[var(--t3)]">{aside}</span> : null}
        </button>
        {/* 메인 줄은 [채운 왕관] [이름]만 (보드 CC-W-01). 즐겨찾기 표시 · 개수는 그대로 */}
        {project.isMain ? null : (
          <Button
            variant="ghost"
            size="xs"
            iconOnly
            disabled={!canFavorite}
            // 툴팁 「즐겨찾기 추가」 / 「즐겨찾기 해제」 (보드 MM-W-02 · docs/03 17-1)
            aria-label={`${isFavorite ? "즐겨찾기 해제" : "즐겨찾기 추가"}: ${project.name}`}
            tip={isFavorite ? "즐겨찾기 해제" : "즐겨찾기 추가"}
            aria-pressed={isFavorite}
            onClick={() => toggleFavoriteProjectId(project.id)}
          >
            {isFavorite ? (
              <StarFilledIcon size={16} aria-hidden className="text-[var(--star)]" />
            ) : (
              <StarIcon size={16} aria-hidden className="text-[var(--t4)]" />
            )}
          </Button>
        )}
      </div>
    );
  };

  const activeResults = keyword
    ? projects.filter((project) => project.name.toLowerCase().includes(keyword))
    : [];
  // 보관한 프로젝트도 검색에는 나온다 (CHANGES-1130 F · 보드 PR-LW-01c 세 번째 줄)
  const archivedResults = keyword
    ? archived.filter((project) => project.name.toLowerCase().includes(keyword))
    : [];
  const results = [...activeResults, ...archivedResults];

  // 보관한 프로젝트 줄: 글자 · 왕관 흐리게, 왕관은 누를 수 없고 별 없음, 오른쪽 「보관됨」. 줄을 누르면 그 프로젝트로 간다
  const archivedRow = (project: Project) => (
    <div
      key={`archived-${project.id}`}
      className={cn(projectRowClassName, "pr-2")}
      onMouseEnter={(event) =>
        followPointer(event.currentTarget.querySelector<HTMLElement>("[data-switcher-row]"))
      }
    >
      <span aria-hidden className="-ml-1.5 inline-flex size-7 shrink-0 items-center justify-center">
        <CrownIcon size={16} className="text-[var(--t4)]" />
      </span>
      <button
        type="button"
        data-switcher-row
        onClick={() => go(getProjectDetailPath(project.id))}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left text-[var(--t3)] outline-none"
      >
        <span className="min-w-0 flex-1 truncate">{highlight(project.name, keyword)}</span>
        <span className="shrink-0 text-xs">보관됨</span>
      </button>
    </div>
  );
  const main = projects.find((project) => project.isMain);
  const favorites = favoriteIds
    .map((id) => byId.get(id))
    .filter((project): project is Project => Boolean(project));
  const recents = getRecentProjectEntries()
    .map((entry) => ({ entry, project: byId.get(entry.id) }))
    .filter((item): item is { entry: { id: number; openedAt: string }; project: Project } =>
      Boolean(item.project),
    )
    .filter((item) => !item.project.isMain && !favoriteIds.includes(item.project.id))
    .slice(0, RECENT_LIMIT);
  // 메인 · 즐겨찾기 · 최근이 모두 비면 최근 수정한 RECENT_LIMIT개를 대신 보인다 (빈 팝오버 방지)
  const latest =
    !main && favorites.length === 0 && recents.length === 0
      ? [...projects]
          .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "") || b.id - a.id)
          .slice(0, RECENT_LIMIT)
      : [];

  const hasNoProjects = !isLoading && projects.length === 0;
  const isNoResult = keyword !== "" && results.length === 0;
  const showNew = hasNoProjects || !isNoResult;
  const showAll = !hasNoProjects;

  const body = (
    <div ref={listRef} className="flex flex-col p-1" onKeyDown={handleKeyDown}>
      {/* 웹 팝오버 머리. 태블릿 팝업 · 모바일 시트는 창 머리가 대신한다 */}
      {isCompact ? null : (
        <div className="px-2 pt-2 pb-1">
          <p className="text-sm font-semibold text-[var(--text)]">{SWITCHER_TITLE}</p>
          <p className="mt-0.5 text-xs text-[var(--t3)]">{SWITCHER_GUIDE}</p>
        </div>
      )}
      <div className="p-1">
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="프로젝트 검색"
          ariaLabel="프로젝트 검색"
        />
      </div>
      {keyword ? (
        <>
          {results.length > 0 ? (
            <>
              <MenuHeader>검색 결과 {results.length}</MenuHeader>
              {activeResults.map((project) => row(project))}
              {archivedResults.map((project) => archivedRow(project))}
            </>
          ) : (
            // 검색 결과 없음 (보드 MS-W-02): 회색 한 줄 → 구분선 → 「모든 프로젝트 보기」만
            <p className="px-2 py-2 text-xs text-[var(--t3)]">
              ‘{query.trim()}’와 일치하는 프로젝트가 없어요
            </p>
          )}
        </>
      ) : (
        <>
          {/* 작은 빈 상태: 회색 한 줄, 아래 「새 프로젝트」는 그대로 */}
          {hasNoProjects ? (
            <p className="px-2 py-2 text-xs text-[var(--t3)]">아직 프로젝트가 없어요</p>
          ) : null}
          {main ? (
            <>
              <MenuHeader>메인</MenuHeader>
              {row(main, undefined, true)}
            </>
          ) : null}
          {favorites.some((project) => !project.isMain) ? (
            <>
              <MenuHeader>
                즐겨찾기{" "}
                <span className="font-normal">
                  {favorites.length}/{MAX_FAVORITES}
                </span>
              </MenuHeader>
              {/* 메인이 된 즐겨찾기는 「메인」 칸에만 (개수는 그대로 · 보드 CC-W-03) */}
              {favorites.filter((project) => !project.isMain).map((project) => row(project))}
            </>
          ) : null}
          {recents.length > 0 ? (
            <>
              <MenuHeader>최근</MenuHeader>
              {recents.map(({ entry, project }) =>
                row(project, formatRelativeTime(entry.openedAt)),
              )}
            </>
          ) : null}
          {latest.length > 0 ? (
            <>
              <MenuHeader>최근 수정</MenuHeader>
              {latest.map((project) =>
                row(project, project.updatedAt ? formatRelativeTime(project.updatedAt) : undefined),
              )}
            </>
          ) : null}
        </>
      )}
      <MenuSeparator />
      {/* 프로젝트가 없으면 「새 프로젝트」만, 검색 결과가 없으면 「모든 프로젝트 보기」만 (보드 MS-W-02) */}
      {showNew ? (
        <button
          type="button"
          data-switcher-row
          onClick={() => go(getNewProjectPath())}
          onMouseEnter={(event) => followPointer(event.currentTarget)}
          className={rowClassName}
        >
          <PlusIcon size={16} aria-hidden className="shrink-0 text-[var(--t2)]" />새 프로젝트
        </button>
      ) : null}
      {showAll ? (
        <Link
          href="/projects"
          data-switcher-row
          onClick={() => {
            onClose();
            onNavigate?.();
          }}
          onMouseEnter={(event) => followPointer(event.currentTarget)}
          className={rowClassName}
        >
          <ProjectIcon size={16} aria-hidden className="shrink-0 text-[var(--t2)]" />
          모든 프로젝트 보기
        </Link>
      ) : null}
    </div>
  );

  if (isCompact) {
    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={SWITCHER_TITLE}
        flush
        header={
          <header className="flex shrink-0 items-start gap-2 pt-2.5 pr-3 pl-6 max-md:pt-1.5">
            <div className="flex min-w-0 flex-1 flex-col pt-1">
              <h2 className="truncate text-lg font-semibold">{SWITCHER_TITLE}</h2>
              <p className="text-xs text-[var(--t3)]">{SWITCHER_GUIDE}</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label="닫기"
              tip="닫기 · Esc"
              onClick={onClose}
            >
              <CloseIcon size={18} aria-hidden />
            </Button>
          </header>
        }
      >
        <div className="px-3 pt-2 pb-3">{body}</div>
      </Modal>
    );
  }

  return (
    <Popover
      isOpen={isOpen}
      onClose={onClose}
      anchorRef={anchorRef}
      title={SWITCHER_TITLE}
      width={320}
      gap={8}
      side="top"
    >
      {body}
    </Popover>
  );
}

// 검색어와 맞는 글자를 굵게 (보드 01-c)
function highlight(name: string, keyword: string) {
  const index = keyword ? name.toLowerCase().indexOf(keyword) : -1;

  if (index < 0) {
    return name;
  }

  return (
    <>
      {name.slice(0, index)}
      <b className="font-semibold">{name.slice(index, index + keyword.length)}</b>
      {name.slice(index + keyword.length)}
    </>
  );
}
