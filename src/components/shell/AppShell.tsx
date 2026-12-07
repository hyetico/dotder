"use client";

import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

import DemoTour from "@/components/shell/DemoTour";
import { HeaderActionsProvider } from "@/components/shell/HeaderActions";
import { PageMetaProvider } from "@/components/shell/PageMeta";
import SaveErrorToast from "@/components/shell/SaveErrorToast";
import ShellHeader from "@/components/shell/ShellHeader";
import ShellSidebar from "@/components/shell/ShellSidebar";
import ShortcutsDialog from "@/components/shell/ShortcutsDialog";
import { useGlobalShortcuts } from "@/components/shell/useGlobalShortcuts";
import { useLayer, usePresence } from "@/components/ui/useLayer";

import { cn } from "@/lib/cn";
import { useMode } from "@/lib/storage/dotderMode";

const COLLAPSED_KEY = "dotder:sidebar-collapsed";
const listeners = new Set<() => void>();

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

function writeCollapsed(value: boolean) {
  try {
    localStorage.setItem(COLLAPSED_KEY, value ? "1" : "0");
  } catch {
    // 저장이 막혀도 이번 화면에서는 접힘 상태를 바꾼다
  }

  listeners.forEach((listener) => listener());
}

/**
 * 앱 틀 (REBUILD 3-1 · 보드 01 · T 01 · M 01 · Layout ① 「바탕 · 패널」).
 * 웹(1024 이상): 바깥 --canvas 위 사이드바 245(접으면 64 막대 · 브라우저에 기억 · REBUILD 6) +
 * 떠 있는 패널(위 · 오른쪽 · 아래 8 · 모서리 12 · --panel · 라이트 그림자 + 가는 선 --panel-line / 다크 가는 선 --sh-panel)
 * 안에 헤더 · 본문, 스크롤은 패널 안. 선은 바깥 1px 링 — 안쪽 outline은 패널 안 내용이 덮어 보이지 않는다.
 * 접고 펼 때 폭이 0.2초 동안 바뀌고, 글자는 접히는 동안 숨는다 (DOC3 14).
 * 모바일: 사이드바 없이 헤더 ☰로 왼쪽 300 시트(보드 M 01-g).
 * 옛 화면이 쓰는 헤더 버튼 자리 · 알림 창 · 상세 드로어 밀림(`--drawer-offset`)을 그대로 받는다.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const isCollapsed = useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    readCollapsed,
    () => false,
  );
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  useGlobalShortcuts({
    onHelp: () => setIsHelpOpen(true),
    onToggleSidebar: () => writeCollapsed(!readCollapsed()),
  });
  // 처음 그릴 때(저장된 접힘 상태를 읽을 때)는 움직이지 않는다
  const [canAnimate, setCanAnimate] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setCanAnimate(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const isDemo = useMode() === "demo";
  // 웹은 패널 안에서 스크롤하므로, 다른 화면으로 가면 패널을 맨 위로 돌린다 (창 스크롤은 Next가 맡는다)
  const panelRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <PageMetaProvider>
      <HeaderActionsProvider>
        {/* 예시로 둘러보기 위 띠 44 (보드 E01): 헤더 · 사이드바가 그 아래에 붙는다 */}
        <div className={cn(isDemo && "[--tour-bar-h:--spacing(11)]")}>
          <Suspense fallback={null}>
            <DemoTour />
          </Suspense>
          <SaveErrorToast />
          {/* 웹(≥1024): 바깥 바탕 --canvas 위에 사이드바(선 없음) + 헤더 · 본문을 담은 떠 있는 패널 하나 · 스크롤은 패널 안에서만
              (Layout ① 「바탕 · 패널」 · CHANGES-2026-12-06-panel). 태블릿 · 모바일은 패널 없이 본문 전체 폭 */}
          <div className="flex min-h-dvh bg-[var(--bg)] text-[var(--text)] lg:h-[calc(100dvh-var(--tour-bar-h))] lg:min-h-0 lg:bg-[var(--canvas)]">
            <aside
              className={cn(
                // 막대 툴팁 · 프로젝트 전환 팝오버가 헤더 위로 뜨도록 헤더보다 한 층 위 (DOC4 --z-sidebar)
                "sticky top-[var(--tour-bar-h)] z-[var(--z-sidebar)] hidden h-[calc(100dvh-var(--tour-bar-h))] shrink-0 lg:block",
                // 펼칠 때만 잘라 낸다 (막대 툴팁은 오른쪽 밖에 뜬다)
                isCollapsed ? "w-16" : "w-61.25 overflow-hidden",
                canAnimate &&
                  "transition-[width] duration-200 ease-in-out motion-reduce:duration-0",
              )}
            >
              <Suspense fallback={null}>
                {/* 웹만 245 + 접기, 접으면 64 막대. 태블릿 · 모바일은 늘 닫고 ☰ 시트 (CHANGES-1201 M-16) */}
                <ShellSidebar
                  isRail={isCollapsed}
                  onToggle={() => writeCollapsed(!isCollapsed)}
                  toggleLabel={isCollapsed ? "사이드바 펼치기" : "사이드바 접기"}
                />
              </Suspense>
            </aside>
            <div
              ref={panelRef}
              className="relative flex min-w-0 flex-1 flex-col transition-[margin-right] duration-[400ms] ease-in-out motion-reduce:duration-0 lg:my-2 lg:mr-[calc(var(--drawer-offset)+var(--spacing)*2)] lg:ml-px lg:overflow-y-auto lg:rounded-[var(--radius-md)] lg:bg-[var(--panel)] lg:shadow-[0_0_0_1px_var(--panel-line),var(--sh-panel)]"
            >
              <Suspense fallback={<div aria-hidden className="h-14 shrink-0" />}>
                <ShellHeader onOpenMenu={() => setIsSheetOpen(true)} />
              </Suspense>
              {/* 본문 안 z-index가 고정 헤더 위로 올라오지 않게 따로 쌓는다 */}
              <main className="page-content isolate min-w-0 flex-1">{children}</main>
            </div>
          </div>
        </div>
        <NavSheet isOpen={isSheetOpen} onClose={() => setIsSheetOpen(false)} />
        <ShortcutsDialog isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
      </HeaderActionsProvider>
    </PageMetaProvider>
  );
}

/** 태블릿 · 모바일 ☰ 시트 (보드 T · M 01-g · CHANGES-1201 M-16): 왼쪽 300 · 그림자 · 덮개, 메뉴 · 닫기 X · Esc · 바깥으로 닫는다. */
function NavSheet({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const { isPresent, isShown } = usePresence(isOpen);

  useLayer({ isOpen, onClose, panelRef });

  // 주소가 바뀌면 닫는다 (메뉴 · 전환 팝오버에서 이동)
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current !== pathname) {
      lastPath.current = pathname;
      onClose();
    }
  }, [onClose, pathname]);

  if (!isPresent || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div className="fixed inset-0 z-[var(--z-drawer)] lg:hidden">
      <div
        aria-hidden
        onClick={onClose}
        className={cn(
          "absolute inset-0 bg-[var(--overlay-board)] transition-opacity duration-150",
          isShown ? "opacity-100" : "opacity-0",
        )}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="메뉴"
        className={cn(
          "absolute inset-y-0 left-0 w-[min(var(--sheet-nav-w),calc(100vw-var(--spacing)*12))] shadow-[8px_0_24px_rgb(0_0_0/15%)] transition-transform duration-[180ms] ease-out motion-reduce:duration-0",
          isShown ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <ShellSidebar fill onToggle={onClose} toggleLabel="메뉴 닫기" onNavigate={onClose} />
      </div>
    </div>,
    document.body,
  );
}
