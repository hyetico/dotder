"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";

import { useQuery } from "@tanstack/react-query";

import MainProjectCard, { MainProjectRailCell } from "@/components/shell/MainProjectCard";
import { SHELL_NAV_ITEMS, findNavItem } from "@/components/shell/navItems";
import ProjectSwitcher from "@/components/shell/ProjectSwitcher";
import { setSearchOpen, useSearchOpen } from "@/components/shell/searchStore";
import { SEARCH_TRIGGER_ATTR } from "@/components/shell/ShellSearch";
import SidebarFavorites from "@/components/shell/SidebarFavorites";
import SidebarSearch from "@/components/shell/SidebarSearch";
import Button from "@/components/ui/Button";
import { CloseIcon, SearchIcon, SettingsIcon, SidebarIcon } from "@/components/ui/icon";

import { getProjects } from "@/features/projects/api/projects";

import { useIsClient } from "@/hooks/useIsClient";
import { cn } from "@/lib/cn";
import { projectColorVar, type ProjectColorKey } from "@/lib/projectPalette";
import { projectQueryKeys } from "@/lib/queryKeys";

type ShellSidebarProps = {
  /** 접힌 막대(64)로 그린다 (태블릿 · 웹에서 접었을 때) */
  isRail?: boolean;
  /** 접기 · 펴기 버튼 (웹). 모바일 시트에서는 닫기 */
  onToggle?: () => void;
  toggleLabel?: string;
  /** 메뉴를 누른 뒤 (모바일 시트 닫기) */
  onNavigate?: () => void;
  /** 모바일 ☰ 시트 안에서 시트 폭(300)을 채운다 */
  fill?: boolean;
};

function Logo({ size = 26 }: { size?: number }) {
  return (
    <span className="flex shrink-0 items-center">
      <Image
        src="/brand/dotder-logo.svg"
        alt=""
        width={size}
        height={Math.round(size * 0.85)}
        unoptimized
        className="logo-light"
      />
      <Image
        src="/brand/dotder-logo-dark.svg"
        alt=""
        width={size}
        height={Math.round(size * 0.85)}
        unoptimized
        className="logo-dark"
      />
    </span>
  );
}

// 접힘 막대 로고 마크 3 × 3 (CMP-Logo 「접힘 마크」 · 조각 6 · 사이 1 · 모서리 1). 색은 로고와 같은 프로젝트 색(다크는 다크 열)
const RAIL_MARK: ProjectColorKey[] = [
  "teal",
  "brown",
  "purple",
  "lime",
  "indigo",
  "mustard",
  "slate",
  "olive",
  "purple",
];

function RailMark() {
  return (
    <span aria-hidden className="inline-grid grid-cols-[repeat(3,--spacing(1.5))] gap-px">
      {RAIL_MARK.map((key, index) => (
        <i
          key={index}
          className="size-1.5 rounded-[var(--radius-tile)]"
          style={{ background: projectColorVar(key) }}
        />
      ))}
    </span>
  );
}

/** 사람 동그라미 (보드 .av): 24 · 12 600 · --avatar-bg · --t2 */
export function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--avatar-bg)] text-xs font-semibold text-[var(--t2)]"
    >
      {name.slice(0, 1)}
    </span>
  );
}

/**
 * 사이드바 (CMP-Nav · Guide ② 「사이드 메뉴」 · Layout ① · CHANGES-2026-12-06-sidebar · 12-07).
 * 펼침 245: 로고 줄 32 → 통합 검색 줄(36 · 위아래 8) → 메뉴(36) → 즐겨찾기(있을 때) → 맨 아래 메인 프로젝트 카드(있을 때) → 설정.
 * 바탕은 바깥 --canvas · 선 없음 · 호버 · 눌림은 사이드바 전용 --nav-hover, 고른 메뉴는 진한 바탕.
 * 막대 64: 로고 마크 3 × 3 · 펼치기 · 검색 · 아이콘 메뉴(36) · 메인 칸(왕관 + 진행 막대) · 설정.
 * 태블릿 · 모바일 ☰ 드로어 안도 같은 모양(`fill`). 사람(아바타 · 이름)은 로그인 전까지 숨긴다.
 */
export default function ShellSidebar({
  isRail = false,
  onToggle,
  toggleLabel,
  onNavigate,
  fill = false,
}: ShellSidebarProps) {
  const pathname = usePathname();
  const active = findNavItem(pathname);
  // 프로젝트 전환 창의 기준: 메인 카드 묶음 (웹 팝오버는 그 위 8에 · CHANGES-2026-12-07 4)
  const switcherRef = useRef<HTMLDivElement>(null);
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const isSearchOpen = useSearchOpen();
  const { data: projects = [] } = useQuery({
    queryKey: projectQueryKeys.all,
    queryFn: getProjects,
  });
  // 서버 그리기에는 프로젝트 데이터가 없어서, 브라우저에 붙은 뒤에만 메인 · 즐겨찾기를 보인다 (하이드레이션 차이 방지)
  const isClient = useIsClient();
  const main = isClient ? (projects.find((project) => project.isMain) ?? null) : null;
  const navRowClassName = (isOn: boolean) =>
    cn(
      "kit-focus flex h-9 shrink-0 items-center gap-2 rounded-[var(--radius-sm)] px-3 text-sm transition-colors duration-120",
      isOn
        ? "bg-[var(--nav-on-bg)] text-[var(--nav-on-fg)]"
        : "text-[var(--text)] hover:bg-[var(--nav-hover)]",
    );
  const railBoxClassName =
    "kit-focus inline-flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] transition-colors duration-120";

  if (isRail) {
    return (
      <nav
        aria-label="메인 메뉴 (접힘)"
        className="flex h-full w-16 flex-col items-center gap-0.5 py-3"
      >
        <span className="inline-flex size-9 shrink-0 items-center justify-center">
          <RailMark />
        </span>
        {onToggle ? (
          <Button
            variant="ghostNav"
            size="xs"
            iconOnly
            aria-label={toggleLabel}
            tip={toggleLabel}
            tipSide="right"
            onClick={onToggle}
          >
            <SidebarIcon size={16} aria-hidden />
          </Button>
        ) : null}
        <button
          type="button"
          aria-label="통합 검색"
          aria-haspopup="dialog"
          aria-expanded={isSearchOpen}
          data-tip="검색"
          data-tip-side="right"
          onClick={() => setSearchOpen(true)}
          className={cn(
            railBoxClassName,
            "my-2 cursor-pointer text-[var(--nav-icon)] hover:bg-[var(--nav-hover)]",
            isSearchOpen && "bg-[var(--nav-hover)]",
          )}
          {...{ [SEARCH_TRIGGER_ATTR]: "" }}
        >
          <SearchIcon size={18} aria-hidden />
        </button>
        {SHELL_NAV_ITEMS.map((item) => {
          const isOn = item === active;
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              aria-current={isOn ? "page" : undefined}
              data-tip={item.label}
              data-tip-side="right"
              onClick={onNavigate}
              className={cn(
                railBoxClassName,
                isOn
                  ? "bg-[var(--nav-on-bg)] text-[var(--nav-on-fg)]"
                  : "text-[var(--nav-icon)] hover:bg-[var(--nav-hover)]",
              )}
            >
              <Icon size={18} aria-hidden />
            </Link>
          );
        })}
        <span className="flex-1" />
        {main ? <MainProjectRailCell project={main} /> : null}
        {/* 아래는 설정만 (가짜 사용자 아바타 · 이름은 숨김 · PRD 숨긴 기능) */}
        <Button
          href="/settings"
          variant="ghostNav"
          size="xs"
          iconOnly
          aria-label="설정"
          tip="설정"
          tipSide="right"
          className="mt-2"
        >
          <SettingsIcon size={16} aria-hidden />
        </Button>
      </nav>
    );
  }

  return (
    <nav
      aria-label="메인 메뉴"
      className={cn(
        "flex h-full flex-col gap-0.5 overflow-y-auto bg-[var(--canvas)] px-2.5 py-3",
        // 시트 폭 300 고정: 이름이 길어도 넓어지지 않게 (M-16)
        fill ? "w-full min-w-0" : "w-61.25",
      )}
    >
      <div className="flex h-8 shrink-0 items-center gap-2 px-1.5">
        <Link
          href="/projects"
          onClick={onNavigate}
          className="kit-focus flex items-center gap-2 rounded-[var(--radius-xs)]"
        >
          <Logo />
          <span className="text-base font-bold tracking-logo text-[var(--text)]">dotder</span>
        </Link>
        {onToggle ? (
          <span className="ml-auto">
            <Button
              variant="ghostNav"
              size="xs"
              iconOnly
              aria-label={toggleLabel}
              tip={toggleLabel}
              onClick={onToggle}
            >
              {/* ☰ 드로어(태블릿 · 모바일) 머리 오른쪽은 닫기 X (CHANGES-1201 M-16) */}
              {fill ? <CloseIcon size={16} aria-hidden /> : <SidebarIcon size={16} aria-hidden />}
            </Button>
          </span>
        ) : null}
      </div>

      <SidebarSearch />

      {SHELL_NAV_ITEMS.map((item) => {
        const isOn = item === active;
        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isOn ? "page" : undefined}
            onClick={onNavigate}
            className={navRowClassName(isOn)}
          >
            <Icon
              size={18}
              aria-hidden
              className={cn("shrink-0", !isOn && "text-[var(--nav-icon)]")}
            />
            {item.label}
          </Link>
        );
      })}

      {isClient ? <SidebarFavorites projects={projects} onNavigate={onNavigate} /> : null}

      {/* 맨 아래: 메인 프로젝트(있을 때 · 제목 줄 위 20) → 설정(위 8) */}
      <div className="mt-auto shrink-0 pt-5">
        {main ? (
          <MainProjectCard
            project={main}
            isSwitcherOpen={isSwitcherOpen}
            onToggleSwitcher={() => setIsSwitcherOpen((open) => !open)}
            anchorRef={switcherRef}
            onNavigate={onNavigate}
          />
        ) : null}
        <div className="mt-2 flex items-center justify-end pt-2">
          <Button href="/settings" variant="ghostNav" size="xs" iconOnly aria-label="설정">
            <SettingsIcon size={16} aria-hidden />
          </Button>
        </div>
      </div>
      <ProjectSwitcher
        isOpen={isSwitcherOpen}
        onClose={() => setIsSwitcherOpen(false)}
        anchorRef={switcherRef}
        onNavigate={onNavigate}
      />
    </nav>
  );
}
