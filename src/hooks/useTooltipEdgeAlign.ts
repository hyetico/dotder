"use client";

import { useEffect } from "react";

// 화면 · 잘리는 칸 끝과 툴팁 사이에 남길 틈
const EDGE_GAP = 8;

/** 툴팁을 자르는 범위: 화면과, overflow가 보이지 않는 조상들의 겹친 가로 범위 */
function getClipRange(element: Element) {
  let left = EDGE_GAP;
  let right = window.innerWidth - EDGE_GAP;

  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (getComputedStyle(parent).overflowX !== "visible") {
      const rect = parent.getBoundingClientRect();
      left = Math.max(left, rect.left);
      right = Math.min(right, rect.right);
    }
  }

  return { left, right };
}

function alignTooltip(element: HTMLElement) {
  const side = element.dataset.tipSide;
  if (side === "right") {
    return;
  }

  const width = Number.parseFloat(getComputedStyle(element, "::after").width);
  if (!Number.isFinite(width) || width <= 0) {
    return;
  }

  const rect = element.getBoundingClientRect();
  const clip = getClipRange(element);
  // 기본 자리: 아래 · 오른쪽 맞춤, bottom은 아래 · 가운데 (globals.css [data-tip])
  const left = side === "bottom" ? rect.left + rect.width / 2 - width / 2 : rect.right - width;

  if (left < clip.left) {
    element.dataset.tipAlign = "start";
  } else if (left + width > clip.right) {
    element.dataset.tipAlign = "end";
  } else {
    delete element.dataset.tipAlign;
  }
}

/**
 * 툴팁이 화면(또는 팝오버 · 사이드바처럼 넘치면 잘리는 칸) 끝에서 잘리지 않게 안쪽으로 맞춘다 (CHANGES-1130 K · 보드 MM-W-02).
 *
 * 왼쪽 끝 요소는 왼쪽 맞춤(`data-tip-align="start"`), 오른쪽 끝 요소는 오른쪽 맞춤(`"end"`).
 * 마우스를 올리거나 초점이 올 때 `[data-tip]` 하나만 잰다. 앱 맨 위(Providers)에서 한 번 부른다.
 *
 * @example
 * useTooltipEdgeAlign();
 */
export function useTooltipEdgeAlign() {
  useEffect(() => {
    const handle = (event: Event) => {
      const target = event.target instanceof Element ? event.target.closest("[data-tip]") : null;
      if (target instanceof HTMLElement) {
        alignTooltip(target);
      }
    };

    document.addEventListener("pointerover", handle, true);
    document.addEventListener("focusin", handle, true);
    return () => {
      document.removeEventListener("pointerover", handle, true);
      document.removeEventListener("focusin", handle, true);
    };
  }, []);
}
