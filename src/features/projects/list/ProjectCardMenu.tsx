"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { useQuery } from "@tanstack/react-query";

import { useFavoriteProjectIds } from "@/components/shell/useFavoriteProjects";
import { DeleteConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  ArchiveIcon,
  CrownIcon,
  DuplicateIcon,
  ForwardIcon,
  StarIcon,
  TrashIcon,
} from "@/components/ui/icon";
import { MenuItem, MenuSeparator, MoreMenu } from "@/components/ui/Menu";

import { projectDeleteDetail } from "@/content/ui";
import { getProjectChildCounts } from "@/features/projects/api/projects";
import { useProjectActions } from "@/features/projects/list/useProjectActions";
import { canBeMainProject } from "@/features/projects/utils/projectUtils";

import { getProjectDetailPath } from "@/lib/projectRoutes";
import { projectQueryKeys } from "@/lib/queryKeys";

import type { Project } from "@/features/projects/types/project";

type ProjectCardMenuProps = {
  project: Project;
  /** 보관함 줄에서는 상세 보기 · 보관 대신 삭제만 */
  variant?: "card" | "archived";
};

/**
 * 프로젝트 ⋮ 메뉴 (보드 EX-W-06 · MM-W-03 · 아이콘 16). 카드 제목 줄 오른쪽 아이콘 버튼 xs 28 · 메뉴 220.
 * 상세 보기 · ─ · 메인 지정/해제 · 즐겨찾기 추가/해제(메인이면 숨김) · 복제 · ─ · 보관 · 삭제(확인창).
 */
export default function ProjectCardMenu({ project, variant = "card" }: ProjectCardMenuProps) {
  const router = useRouter();
  const actions = useProjectActions();
  const favoriteIds = useFavoriteProjectIds();
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const { data: childCounts } = useQuery({
    queryKey: [...projectQueryKeys.detail(project.id), "children"],
    queryFn: () => getProjectChildCounts(project.id),
    enabled: isDeleteOpen,
  });
  const isFavorite = favoriteIds.includes(project.id);

  return (
    <>
      <MoreMenu
        label={`‘${project.name}’ 메뉴`}
        size={variant === "card" ? "xs" : "sm"}
        onCard={variant === "card"}
        orientation="vertical"
      >
        {(close) => {
          const run = (action: () => void) => () => {
            close();
            action();
          };

          return variant === "archived" ? (
            <MenuItem danger icon={<TrashIcon />} onSelect={run(() => setIsDeleteOpen(true))}>
              삭제
            </MenuItem>
          ) : (
            <>
              {/* 순서 · 모양은 보드 EX-W-06 · MM-W-03 · 상세 ⋯(PR-LW-03e)와 같게: 아이콘 16 · 14 · 줄 36 (CHANGES-1201 D) */}
              <MenuItem
                icon={<ForwardIcon />}
                onSelect={run(() => router.push(getProjectDetailPath(project.id)))}
              >
                상세 보기
              </MenuItem>
              <MenuSeparator />
              <MenuItem
                icon={<CrownIcon />}
                // 진행 중인 프로젝트만 메인 (CHANGES-1130 E · 상세 ⋯와 같은 조건)
                disabled={!project.isMain && !canBeMainProject(project)}
                onSelect={run(() => void actions.toggleMain(project))}
              >
                {project.isMain ? "메인 해제" : "메인 지정"}
              </MenuItem>
              {/* 메인 프로젝트는 즐겨찾기에 넣지 않아서 숨긴다 (CHANGES-1130 K · 보드 EX-W-06) */}
              {project.isMain ? null : (
                <MenuItem icon={<StarIcon />} onSelect={run(() => actions.toggleFavorite(project))}>
                  {isFavorite ? "즐겨찾기 해제" : "즐겨찾기 추가"}
                </MenuItem>
              )}
              <MenuItem
                icon={<DuplicateIcon />}
                onSelect={run(() => void actions.duplicate(project))}
              >
                복제
              </MenuItem>
              <MenuSeparator />
              <MenuItem icon={<ArchiveIcon />} onSelect={run(() => void actions.archive(project))}>
                보관
              </MenuItem>
              <MenuItem danger icon={<TrashIcon />} onSelect={run(() => setIsDeleteOpen(true))}>
                삭제
              </MenuItem>
            </>
          );
        }}
      </MoreMenu>
      <DeleteConfirmDialog
        target="프로젝트"
        detail={childCounts ? projectDeleteDetail(childCounts) : undefined}
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={() => {
          setIsDeleteOpen(false);
          void actions.remove(project);
        }}
      />
    </>
  );
}
