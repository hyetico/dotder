"use client";

import { useSyncExternalStore } from "react";

let isOpen = false;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

/**
 * 통합 검색 창(01-e)을 열고 닫는다. 헤더(태블릿 · 모바일) · 사이드바 검색 줄(웹) · ⌘K가 같은 창을 쓴다.
 *
 * @example
 * setSearchOpen(true);
 */
export function setSearchOpen(next: boolean) {
  if (isOpen !== next) {
    isOpen = next;
    emit();
  }
}

/**
 * 통합 검색 창이 열려 있는지 (사이드바 검색 줄은 열린 동안 --nav-hover 바탕).
 *
 * @example
 * const isSearchOpen = useSearchOpen();
 */
export function useSearchOpen() {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => isOpen,
    () => false,
  );
}
