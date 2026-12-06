import type { CSSProperties } from "react";

import { dotderIcons, type DotderIconName } from "@/components/ui/icon/dotderIcons";
import { strokeBySize, type IconPx } from "@/components/ui/icon/iconSize";

export type AppIconProps = {
  /** 닷더 아이콘 이름 (CMP-Icon) */
  name: DotderIconName;
  /** px. 12 · 14 · 16 · 18 · 48 (자리별 크기는 `iconSize`). 선 굵기는 이 값에서 정해진다. 기본 16 */
  size?: IconPx;
  className?: string;
  style?: CSSProperties;
};

/**
 * 닷더 아이콘을 그린다 (CMP-Icon). 선은 currentColor · 둥근 끝,
 * 점 · 「켜짐」 모양만 채움. 늘 장식이라 읽는 기기에는 숨긴다(aria-hidden).
 *
 * @example
 * <AppIcon name="plus" size={16} />
 */
export default function AppIcon({ name, size = 16, className, style }: AppIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      strokeWidth={strokeBySize[size]}
      className={className}
      style={style}
      aria-hidden
      focusable="false"
      // 데이터는 저장소 안 고정 SVG(dotderIcons.ts)라 바깥 입력이 들어가지 않는다
      dangerouslySetInnerHTML={{ __html: dotderIcons[name] }}
    />
  );
}

/** 이름이 정해진 아이콘 컴포넌트 (`<PlusIcon size={16} />`) */
export type IconComponent = (
  props: Omit<AppIconProps, "name"> & { "aria-hidden"?: boolean },
) => React.JSX.Element;

/**
 * 이름을 정해 둔 아이콘 컴포넌트를 만든다. 화면에서는 `PlusIcon`처럼 이것을 쓴다.
 *
 * @param name - 닷더 아이콘 이름
 */
export function createIcon(name: DotderIconName): IconComponent {
  function DotderIcon({ size, className, style }: Omit<AppIconProps, "name">) {
    return <AppIcon name={name} size={size} className={className} style={style} />;
  }
  DotderIcon.displayName = `DotderIcon(${name})`;
  return DotderIcon;
}
