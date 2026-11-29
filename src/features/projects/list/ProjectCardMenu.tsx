"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { useQuery } from "@tanstack/react-query";

import { useFavoriteProjectIds } from "@/components/shell/useFavoriteProjects";
import { DeleteConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Archive, ChevronRight, Copy, Crown, Star, Trash2 } from "@/components/ui/icon";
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
  /** 보관함 줄에서는 열기 · 보관 대신 삭제만 */
  variant?: "card" | "archived";
};

/**
 * 프로젝트 ⋯ 메뉴 (REBUILD 6-1 · 프로토타입 pmenu). 카드 제목 줄 오른쪽 아이콘 버튼 xs 28.
 * 열기 · 메인 프로젝트로 지정/해제 · 즐겨찾기에 추가/빼기 · 복제 · 보관하기 · ─ · 삭제(확인창).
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
      >
        {(close) => {
          const run = (action: () => void) => () => {
            close();
            action();
          };

          return variant === "archived" ? (
            <MenuItem danger icon={<Trash2 />} onSelect={run(() => setIsDeleteOpen(true))}>
              삭제
            </MenuItem>
          ) : (
            <>
              <MenuItem
                icon={<ChevronRight />}
                onSelect={run(() => router.push(getProjectDetailPath(project.id)))}
              >
                열기
              </MenuItem>
              <MenuItem
                icon={<Crown />}
                // 진행 중인 프로젝트만 메인 (CHANGES-1130 E · 상세 ⋯와 같은 조건)
                disabled={!project.isMain && !canBeMainProject(project)}
                onSelect={run(() => void actions.toggleMain(project))}
              >
                {project.isMain ? "메인 프로젝트 해제" : "메인 프로젝트로 지정"}
              </MenuItem>
              <MenuItem icon={<Star />} onSelect={run(() => actions.toggleFavorite(project))}>
                {isFavorite ? "즐겨찾기에서 빼기" : "즐겨찾기에 추가"}
              </MenuItem>
              <MenuItem icon={<Copy />} onSelect={run(() => void actions.duplicate(project))}>
                복제
              </MenuItem>
              <MenuItem icon={<Archive />} onSelect={run(() => void actions.archive(project))}>
                보관하기
              </MenuItem>
              <MenuSeparator />
              <MenuItem danger icon={<Trash2 />} onSelect={run(() => setIsDeleteOpen(true))}>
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
