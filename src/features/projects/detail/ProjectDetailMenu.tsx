"use client";

import {
  ArchiveIcon,
  CalendarIcon,
  CrownIcon,
  DuplicateIcon,
  EditIcon,
  StarIcon,
  TrashIcon,
} from "@/components/ui/icon";
import { MenuItem, MenuSeparator, MoreMenu } from "@/components/ui/Menu";

import {
  MAIN_ONLY_IN_PROGRESS_TIP,
  canBeMainProject,
  getProjectEditLockTip,
  isShownAsMain,
} from "@/features/projects/utils/projectUtils";

import type { ButtonVariant } from "@/components/ui/Button";
import type { Project } from "@/features/projects/types/project";

type ProjectDetailMenuProps = {
  project: Project;
  isFavorite: boolean;
  /** 태블릿 · 모바일만 맨 위에 「수정」. 웹은 헤더 [수정] 버튼이 맡아서 넣지 않는다 (11.25) */
  showEdit?: boolean;
  onEdit?: () => void;
  /** 웹 헤더 secondary · 태블릿 · 모바일 ghost (보드 03 · T · M 03) */
  variant: ButtonVariant;
  onToggleMain: () => void;
  onToggleFavorite: () => void;
  onDuplicate: () => void;
  onChangeDeadline: () => void;
  onArchive: () => void;
  onDelete: () => void;
};

/**
 * 상세 ⋯ 메뉴 (보드 03-e · 프로토타입 pmenu). 메뉴 280, 모바일은 아래 시트 「프로젝트」.
 * (태블릿 · 모바일만 수정) · 메인 지정(설명 한 줄)/해제 · 즐겨찾기 추가/해제(메인이면 숨김) · 복제 · 마감일 변경(03-g · 프로토타입) ·
 * ─ · 보관 · 삭제(빨강).
 */
export default function ProjectDetailMenu({
  project,
  isFavorite,
  showEdit = false,
  onEdit,
  variant,
  onToggleMain,
  onToggleFavorite,
  onDuplicate,
  onChangeDeadline,
  onArchive,
  onDelete,
}: ProjectDetailMenuProps) {
  const isMain = isShownAsMain(project);

  return (
    <MoreMenu label="더보기" title="프로젝트" size="sm" variant={variant} width={280}>
      {(close) => {
        const run = (action: () => void) => () => {
          close();
          action();
        };

        return (
          <>
            {showEdit && onEdit ? (
              // 보류는 흐림 + 툴팁 (CHANGES-1201 M-19)
              <MenuItem
                icon={<EditIcon />}
                disabled={project.status === "ON_HOLD"}
                disabledTip={getProjectEditLockTip(project)}
                onSelect={run(onEdit)}
              >
                수정
              </MenuItem>
            ) : null}
            {/* 진행 중(지연 포함)만 메인 (CHANGES-1130 E · CHANGES-1201 M-25): 아니면 「메인 지정」 흐림 + 툴팁 */}
            <MenuItem
              icon={<CrownIcon />}
              onSelect={run(onToggleMain)}
              disabled={!isMain && !canBeMainProject(project)}
              disabledTip={
                !isMain && !canBeMainProject(project) ? MAIN_ONLY_IN_PROGRESS_TIP : undefined
              }
              help={isMain ? undefined : "사이드바 맨 위 메인 프로젝트 칸에 고정돼요 (1개)"}
            >
              {isMain ? "메인 해제" : "메인 지정"}
            </MenuItem>
            {/* 메인 프로젝트는 즐겨찾기에 넣지 않아서 숨긴다 (CHANGES-1130 K · 보드 PR-LW-03e) */}
            {project.isMain ? null : (
              <MenuItem icon={<StarIcon />} onSelect={run(onToggleFavorite)}>
                {isFavorite ? "즐겨찾기 해제" : "즐겨찾기 추가"}
              </MenuItem>
            )}
            <MenuItem icon={<DuplicateIcon />} onSelect={run(onDuplicate)}>
              복제
            </MenuItem>
            {/* 완료한 프로젝트는 마감일을 바꿀 수 없다 (CHANGES-1130 D) */}
            {project.status === "DONE" ? null : (
              <MenuItem icon={<CalendarIcon />} onSelect={run(onChangeDeadline)}>
                마감일 변경
              </MenuItem>
            )}
            <MenuSeparator />
            <MenuItem icon={<ArchiveIcon />} onSelect={run(onArchive)}>
              보관
            </MenuItem>
            <MenuItem danger icon={<TrashIcon />} onSelect={run(onDelete)}>
              삭제
            </MenuItem>
          </>
        );
      }}
    </MoreMenu>
  );
}
