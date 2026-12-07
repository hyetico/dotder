"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

import Drawer from "@/components/ui/Drawer";
import { useIsMobile, useLayer } from "@/components/ui/useLayer";

import { cn } from "@/lib/cn";

const GAP = 6;
const EDGE = 8;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
// 단순 메뉴의 줄 (⋯ 메뉴 · 정렬 · 묶기 · 하나 고르기)
const MENU_ROW =
  '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="option"]';

const tabbables = (root: ParentNode) =>
  [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) => element.tabIndex >= 0 && element.getClientRects().length > 0,
  );

/** 안의 누를 곳이 모두 메뉴 줄이면 단순 메뉴, 입력칸 · 체크 · 달력 · 다른 버튼이 하나라도 있으면 입력 팝오버 */
const isSimpleMenu = (panel: HTMLElement) => {
  const items = tabbables(panel);
  return items.length > 0 && items.every((item) => item.matches(MENU_ROW));
};

// 연 버튼 다음 누를 곳 (드로어 · 모달 안이면 그 안에서만, 끝이면 처음으로)
const nextAfter = (anchor: HTMLElement, panel: HTMLElement) => {
  const scope = anchor.closest<HTMLElement>('[aria-modal="true"]') ?? document.body;
  const items = tabbables(scope).filter((item) => !panel.contains(item));
  return (
    items.find(
      (item) =>
        !anchor.contains(item) &&
        anchor.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING,
    ) ?? items[0]
  );
};

type PopoverProps = {
  isOpen: boolean;
  onClose: () => void;
  /** 붙일 기준 요소 (연 버튼 · 칸) */
  anchorRef: RefObject<HTMLElement | null>;
  /** 읽는 이름. 모바일 시트에서는 제목으로 보인다 */
  title: string;
  /** 폭: 메뉴 220(기본) · 정렬 · 묶기 200 · 필터 280 · 달력 282 · 프로젝트 고르기 300(보드 10-d) · 프로젝트 전환 320 · "anchor"는 기준 요소 폭 */
  width?: 200 | 220 | 280 | 282 | 300 | 320 | 340 | "anchor";
  /** 기준 요소의 왼쪽(기본) · 오른쪽 끝 · 가운데에 맞춘다 (가운데: 즐겨찾기 추가 카드의 + 아이콘 아래) */
  align?: "start" | "end" | "center";
  /** 역할. 메뉴면 "menu" */
  role?: "menu" | "dialog" | "listbox";
  /** 기준 요소와 띄우는 거리. 기본 6, 사이드바 메인 카드 위에 뜨는 프로젝트 전환은 8 (PR-LW-01b) */
  gap?: 4 | 6 | 8;
  /** 놓는 쪽. 기본은 아래(모자라면 위로 뒤집힘), "top"은 늘 기준 요소 위 (사이드바 맨 아래 ⇅ 전환 창) */
  side?: "bottom" | "top";
  /** 모바일 시트에서 줄을 좌우 8씩 넓힌다 (보드 M 01-j). ⋯ 메뉴 시트는 넓히지 않는다 (보드 M 03-e) */
  sheetBleed?: boolean;
  /**
   * 모바일에서도 바텀시트 대신 칸 아래 팝오버로 띄운다. 폼 안 고르기 칸(프로젝트 등)은 칸 바로 아래에 연다
   * (CHANGES-1201 M-17 · Components 「검색이 있는 목록은 태블릿 · 모바일도 같은 팝오버」)
   */
  isInlineOnMobile?: boolean;
  children: ReactNode;
};

const widthClassName = {
  200: "w-50",
  220: "w-55",
  280: "w-70",
  282: "w-70.5",
  300: "w-75",
  320: "w-80",
  340: "w-85",
} as const;

/**
 * 팝오버 (보드 .pop · 프로토타입 sheetOrPop). 기준 요소 아래 6에 붙고, 화면 아래가 모자라면 위로 뒤집힌다.
 * 바탕 --surface · 테두리 --border · 모서리 12 · 그림자 --shadow-pop · 안쪽 4.
 * Esc · 바깥 누르기로 닫고 연 요소로 초점을 돌린다. 모바일(767 이하)은 같은 내용을 아래 시트로 연다.
 *
 * Tab (웹 · 태블릿): 안의 누를 곳이 모두 메뉴 줄(menuitem · option)인 단순 메뉴는 닫고 연 버튼 다음으로 간다
 * (Shift+Tab은 연 버튼으로). 입력칸 · 체크 · 달력 등이 있는 입력 팝오버는 안에서만 돈다. 모바일 시트는 시트가 맡는다.
 *
 * @example
 * <Popover isOpen={open} onClose={close} anchorRef={buttonRef} title="정렬" width={200}>…</Popover>
 */
export default function Popover({
  isOpen,
  onClose,
  anchorRef,
  title,
  width = 220,
  align = "start",
  role = "dialog",
  gap = GAP,
  side = "bottom",
  sheetBleed = true,
  isInlineOnMobile = false,
  children,
}: PopoverProps) {
  const isMobile = useIsMobile();

  if (isMobile && !isInlineOnMobile) {
    return (
      <Drawer isOpen={isOpen} onClose={onClose} title={title}>
        <div role={role} aria-label={title} className={cn("flex flex-col", sheetBleed && "-mx-2")}>
          {children}
        </div>
      </Drawer>
    );
  }

  return isOpen ? (
    <FloatingPanel
      onClose={onClose}
      anchorRef={anchorRef}
      title={title}
      width={width}
      align={align}
      role={role}
      gap={gap}
      side={side}
    >
      {children}
    </FloatingPanel>
  ) : null;
}

function FloatingPanel({
  onClose,
  anchorRef,
  title,
  width,
  align,
  role,
  gap,
  side,
  children,
}: Omit<PopoverProps, "isOpen"> &
  Required<Pick<PopoverProps, "width" | "align" | "role" | "gap" | "side">>) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ top: number; left: number; width?: number } | null>(null);
  const isTop = useLayer({
    isOpen: true,
    onClose,
    panelRef,
    lockScroll: false,
    trapFocus: false,
  });

  // 부르는 쪽이 매번 새 함수를 넘겨도 위치 계산이 다시 돌지 않게 ref로 받는다
  const onCloseRef = useRef(onClose);
  const isTopRef = useRef(isTop);

  useEffect(() => {
    onCloseRef.current = onClose;
    isTopRef.current = isTop;
  });

  useLayoutEffect(() => {
    const update = () => {
      const anchor = anchorRef.current?.getBoundingClientRect();
      const panel = panelRef.current;

      if (!anchor || !panel) {
        return;
      }

      const panelWidth = width === "anchor" ? anchor.width : panel.offsetWidth;
      const panelHeight = panel.offsetHeight;
      let left =
        align === "end"
          ? anchor.right - panelWidth
          : align === "center"
            ? anchor.left + anchor.width / 2 - panelWidth / 2
            : anchor.left;
      left = Math.max(EDGE, Math.min(left, window.innerWidth - panelWidth - EDGE));
      let top = anchor.bottom + gap;

      if (side === "top") {
        top = Math.max(EDGE, anchor.top - panelHeight - gap);
      } else if (top + panelHeight > window.innerHeight - EDGE) {
        top = Math.max(EDGE, anchor.top - panelHeight - gap);
      }

      const nextWidth = width === "anchor" ? anchor.width : undefined;
      setPlace((prev) =>
        prev && prev.top === top && prev.left === left && prev.width === nextWidth
          ? prev
          : { top, left, width: nextWidth },
      );
    };

    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;

      if (
        isTopRef.current() &&
        !panelRef.current?.contains(target) &&
        !anchorRef.current?.contains(target)
      ) {
        onCloseRef.current();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [align, anchorRef, gap, side, width]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const panel = panelRef.current;

      if (event.key !== "Tab" || !panel || !isTopRef.current()) {
        return;
      }

      if (isSimpleMenu(panel)) {
        const anchor = anchorRef.current;
        event.preventDefault();
        const target = anchor && (event.shiftKey ? anchor : nextAfter(anchor, panel));
        onCloseRef.current();
        // 닫히면서 연 버튼으로 초점이 돌아간 뒤에 옮긴다
        window.setTimeout(() => target?.focus(), 0);
        return;
      }

      const items = tabbables(panel);
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (!first) {
        return;
      }

      if (!panel.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [anchorRef]);

  return createPortal(
    <div
      ref={panelRef}
      role={role}
      aria-label={title}
      // 바깥 누르기를 보는 쪽(빠른 추가 카드 등)이 「떠 있는 층 안」인지 알 수 있게
      data-layer
      className={cn(
        "fixed z-[var(--z-popover)] flex flex-col rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-1 text-[var(--text)] shadow-[var(--shadow-pop)]",
        width !== "anchor" && widthClassName[width],
      )}
      style={
        place
          ? { top: place.top, left: place.left, width: place.width }
          : { top: 0, left: 0, visibility: "hidden" }
      }
    >
      {children}
    </div>,
    document.body,
  );
}
