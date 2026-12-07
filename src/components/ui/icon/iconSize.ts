/**
 * 자리별 아이콘 크기 (CMP-Icon · CHANGES-2026-12-06 2장). 웹 · 태블릿 · 모바일 같음.
 * 작은 표시 · 마감 깃발 12 · 속성 줄 · 줄 안 14 · 글자 옆 · xs 버튼 16 ·
 * 아이콘만 버튼(sm 36 이상) · 사이드바 메뉴 18 · 빈 상태 48.
 */
export const iconSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 48,
} as const;

/** 크기별 선 굵기 (24 칸 기준). 작을수록 굵게 해서 같은 무게로 보이게 한다 */
export const strokeBySize = {
  12: 2.5,
  14: 2.5,
  16: 2.5,
  18: 2.25,
  20: 2,
  24: 2,
  48: 1.25,
} as const;

/** 그릴 수 있는 px 크기 */
export type IconPx = keyof typeof strokeBySize;

export type IconSize = keyof typeof iconSize;
