"use client";

import Link from "next/link";

import { useFavoriteProjectIds } from "@/components/shell/useFavoriteProjects";

import { projectColorVar } from "@/lib/projectPalette";
import { getProjectDetailPath } from "@/lib/projectRoutes";

import type { Project } from "@/features/projects/types/project";

type SidebarFavoritesProps = {
  /** 지금 프로젝트 목록 (사이드바가 읽은 것) */
  projects: readonly Project[];
  /** 줄을 누른 뒤 (☰ 드로어 닫기) */
  onNavigate?: () => void;
};

/**
 * 사이드바 즐겨찾기 (CMP-Nav · Guide ② 「사이드 메뉴」). 메뉴 아래 · 제목 줄 28(위 20 · 12 회색) ↔ 첫 줄 2 ·
 * 줄은 메뉴 줄과 같은 36(색 점 10 + 이름 한 줄 말줄임) · 호버 --nav-hover. 메인은 맨 아래 카드에만 보여 여기서 뺀다(전환 창과 같음).
 * 보일 줄이 없으면 제목까지 숨긴다(자리 없음).
 *
 * @example
 * <SidebarFavorites projects={projects} onNavigate={close} />
 */
export default function SidebarFavorites({ projects, onNavigate }: SidebarFavoritesProps) {
  const favoriteIds = useFavoriteProjectIds();
  const favorites = favoriteIds
    .map((id) => projects.find((project) => project.id === id))
    .filter((project): project is Project => Boolean(project) && !project?.isMain);

  if (favorites.length === 0) {
    return null;
  }

  return (
    <>
      <p className="mt-5 flex h-7 shrink-0 items-center px-3 text-xs text-[var(--t3)]">즐겨찾기</p>
      {favorites.map((project) => (
        <Link
          key={project.id}
          href={getProjectDetailPath(project.id)}
          onClick={onNavigate}
          className="kit-focus flex h-9 shrink-0 items-center gap-2 rounded-[var(--radius-sm)] px-3 text-sm text-[var(--text)] transition-colors duration-120 hover:bg-[var(--nav-hover)]"
        >
          <span aria-hidden className="inline-flex size-4.5 shrink-0 items-center justify-center">
            <i
              className="size-2.5 rounded-full"
              style={{ background: projectColorVar(project.color) }}
            />
          </span>
          <span className="min-w-0 flex-1 truncate">{project.name}</span>
        </Link>
      ))}
    </>
  );
}
