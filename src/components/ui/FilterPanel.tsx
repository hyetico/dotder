"use client";

import { useId, useState, type ReactNode, type RefObject } from "react";

import BottomSheet from "@/components/ui/BottomSheet";
import Button from "@/components/ui/Button";
import Checkbox from "@/components/ui/Checkbox";
import { BackIcon, ForwardIcon, SearchIcon } from "@/components/ui/icon";
import Popover from "@/components/ui/Popover";
import Switch from "@/components/ui/Switch";
import { useIsMobile } from "@/components/ui/useLayer";

export type FilterOption = {
  value: string;
  label: string;
  /** 이 값을 고르면 남는 개수 (오른쪽 12 --t3) */
  count?: number;
  /** 이름 앞 표시 (프로젝트 색 점 등) */
  leading?: ReactNode;
};

export type FilterCategory = {
  key: string;
  /** 분류 이름. 예: 「프로젝트」 · 「우선순위」 */
  label: string;
  /** 분류 줄 아이콘 16 */
  icon: ReactNode;
  options: FilterOption[];
  selected: string[];
  onChange: (values: string[]) => void;
};

const rowClassName =
  "kit-focus flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-[var(--radius-xs)] px-3 text-left text-sm transition-colors duration-120 hover:bg-[var(--s3)] max-md:min-h-11";

function SearchRow({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="flex h-10 shrink-0 items-center gap-2 border-b border-[var(--divider)] px-4 text-sm">
      <SearchIcon size={16} aria-hidden className="shrink-0 text-[var(--t3)]" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="kit-input min-w-0 flex-1 bg-transparent outline-none placeholder:text-[var(--t3)]"
      />
    </label>
  );
}

/**
 * 필터 2단계 안쪽 (보드 PR-LW-10c · 10d · CHANGES-1201 M-2).
 * 틀은 보기 창과 같다: 너비 280 · 머리 48(제목 16) · 검색 40 · 줄 36 · 시작선 16 · 바닥 40 (Guide ④ · CMP-Popover · M-012).
 * ① 머리 「필터」(초기화 없음) · 「필터…」 검색 + 분류 줄(아이콘 16 · 이름 · 고른 개수 배지 · ›) →
 * ② ‹ 분류 이름 / 검색 / 고른 것 위 · 체크 · 7줄 보이고 스크롤 / 바닥 「n / 전체 · 지우기」(그 분류만 비움).
 * 고르면 바로 적용한다. 팝오버 · 바텀시트는 `ToolLayer`가 맡는다.
 *
 * @example
 * <FilterPanel categories={[{ key: "priority", label: "우선순위", icon: <ChartNoAxesColumnIncreasing size={16} />, options, selected, onChange }]} />
 */
export function FilterPanel({ categories }: { categories: FilterCategory[] }) {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [innerQuery, setInnerQuery] = useState("");
  const active = categories.find((category) => category.key === activeKey);

  if (active) {
    const words = innerQuery.trim().toLowerCase();
    const match = (option: FilterOption) => !words || option.label.toLowerCase().includes(words);
    const picked = active.options.filter(
      (option) => active.selected.includes(option.value) && match(option),
    );
    const rest = active.options.filter(
      (option) => !active.selected.includes(option.value) && match(option),
    );
    const toggle = (value: string) =>
      active.onChange(
        active.selected.includes(value)
          ? active.selected.filter((item) => item !== value)
          : [...active.selected, value],
      );
    const row = (option: FilterOption) => (
      <label key={option.value} className={rowClassName}>
        <Checkbox
          checked={active.selected.includes(option.value)}
          onChange={() => toggle(option.value)}
          label={option.label}
        />
        {option.leading}
        <span className="min-w-0 flex-1 truncate">{option.label}</span>
        {option.count != null ? (
          <span className="text-xs text-[var(--t3)] tabular-nums">{option.count}</span>
        ) : null}
      </label>
    );

    return (
      <div className="flex flex-col">
        <div className="flex h-12 shrink-0 items-center gap-1 pr-2 pl-2">
          <Button
            variant="ghost"
            size="xs"
            iconOnly
            aria-label="뒤로"
            onClick={() => {
              setActiveKey(null);
              setInnerQuery("");
            }}
          >
            <BackIcon size={16} aria-hidden />
          </Button>
          <strong className="min-w-0 flex-1 truncate text-base font-semibold">
            {active.label}
          </strong>
        </div>
        <SearchRow
          value={innerQuery}
          onChange={setInnerQuery}
          placeholder={`${active.label} 검색`}
        />
        {/* 7줄(36)이 보이고 스크롤 */}
        <div className="flex max-h-63 flex-col overflow-y-auto p-1 max-md:max-h-none [&>*]:shrink-0">
          {picked.map(row)}
          {picked.length > 0 && rest.length > 0 ? (
            <span aria-hidden className="my-1 h-px bg-[var(--divider)]" />
          ) : null}
          {rest.map(row)}
          {picked.length + rest.length === 0 ? (
            <span className="px-2 py-1.5 text-sm text-[var(--t3)]">찾는 항목이 없어요</span>
          ) : null}
        </div>
        <div className="flex h-10 shrink-0 items-center gap-2 border-t border-[var(--divider)] pr-2 pl-4">
          <span className="flex-1 text-xs text-[var(--t3)] tabular-nums">
            {active.selected.length} / {active.options.length}
          </span>
          <Button
            variant="ghost"
            size="xs"
            disabled={active.selected.length === 0}
            onClick={() => active.onChange([])}
          >
            지우기
          </Button>
        </div>
      </div>
    );
  }

  const words = query.trim().toLowerCase();
  const shown = categories.filter(
    (category) =>
      !words ||
      category.label.toLowerCase().includes(words) ||
      category.options.some((option) => option.label.toLowerCase().includes(words)),
  );

  return (
    <div className="flex flex-col">
      <div className="flex h-12 shrink-0 items-center px-4 max-md:hidden">
        <strong className="text-base font-semibold">필터</strong>
      </div>
      <SearchRow value={query} onChange={setQuery} placeholder="필터…" />
      <div className="flex flex-col p-1">
        {shown.map((category) => (
          <button
            key={category.key}
            type="button"
            onClick={() => {
              setActiveKey(category.key);
              // 분류 이름이 아니라 값으로 찾았으면 ②에서도 그 글로 거른다
              setInnerQuery(
                words && !category.label.toLowerCase().includes(words) ? query.trim() : "",
              );
            }}
            className={rowClassName}
          >
            <span className="flex shrink-0 text-[var(--t2)]">{category.icon}</span>
            <span className="min-w-0 flex-1 truncate">{category.label}</span>
            {category.selected.length > 0 ? (
              <span className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-[var(--radius-full)] bg-[var(--primary)] px-1.25 text-xs leading-4.5 text-[var(--on-primary)] tabular-nums">
                {category.selected.length}
              </span>
            ) : null}
            <ForwardIcon size={16} aria-hidden className="shrink-0 text-[var(--t3)]" />
          </button>
        ))}
        {shown.length === 0 ? (
          <span className="px-2 py-1.5 text-sm text-[var(--t3)]">찾는 항목이 없어요</span>
        ) : null}
      </div>
    </div>
  );
}

/**
 * 보기 팝오버 안쪽 (보드 PR-LW-10e · 01j · 04d · 09e · CHANGES-1201 M-2).
 * 머리 48 「보기 · 초기화」 + 줄 36(이름 + 고르기 148). 줄은 `ViewRow` · `ViewSwitchRow`로 넣는다.
 *
 * @example
 * <ViewPanel onReset={reset} isDefault={isDefault}><ViewRow label="정렬"><Select size="sm" … /></ViewRow></ViewPanel>
 */
export function ViewPanel({
  onReset,
  isDefault,
  children,
}: {
  onReset: () => void;
  /** 모두 기본값이라 [초기화]를 흐리게 */
  isDefault: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col">
      {/* 모바일은 시트 머리 「보기」 · 바닥 [초기화] [완료]라 숨김 */}
      <div className="flex h-12 shrink-0 items-center pr-2 pl-4 max-md:hidden">
        <strong className="flex-1 text-base font-semibold">보기</strong>
        <Button variant="ghost" size="xs" disabled={isDefault} onClick={onReset}>
          초기화
        </Button>
      </div>
      <div className="flex flex-col py-1">{children}</div>
    </div>
  );
}

/** 보기 팝오버 한 줄: 왼쪽 이름 · 오른쪽 고르기 148 (보드 PR-LW-10e) */
export function ViewRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-9 items-center gap-3 px-4 text-sm">
      <span className="flex-1">{label}</span>
      {children}
    </div>
  );
}

/** 보기 팝오버 스위치 줄: 「완료 항목 숨기기」 (보드 PR-LW-10e) */
export function ViewSwitchRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const labelId = useId();

  return (
    <div className="flex min-h-9 items-center gap-3 px-4 text-sm">
      <span id={labelId} className="flex-1">
        {label}
      </span>
      <Switch checked={checked} onChange={onChange} labelledBy={labelId} />
    </div>
  );
}

/**
 * 필터 · 보기를 여는 자리 (CHANGES-1201 M-2 · M-5 · M-012). 웹 · 태블릿은 버튼 바로 아래 8 팝오버 280(오른쪽 끝 맞춤),
 * 모바일(767 이하)만 바텀시트. 필터 시트 바닥은 [결과 n개 보기], 보기 시트 바닥은 [초기화] [완료] (Guide ④ 「기기별」).
 *
 * @example
 * <ToolLayer isOpen={open} onClose={close} anchorRef={filterRef} title="필터" width={280} resultCount={9} onReset={reset}><FilterPanel … /></ToolLayer>
 */
export function ToolLayer({
  isOpen,
  onClose,
  anchorRef,
  title,
  width,
  kind = "filter",
  resultCount,
  onReset,
  isResetDisabled,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
  title: string;
  /** 웹 팝오버 폭. 필터 · 보기 모두 280 (한 틀) */
  width: 280;
  /** 보기 창이면 모바일 시트 바닥이 [초기화] [완료] */
  kind?: "filter" | "view";
  /** 지금 조건의 결과 수 (시트 맨 아래 버튼) */
  resultCount: number;
  onReset: () => void;
  isResetDisabled?: boolean;
  children: ReactNode;
}) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <BottomSheet
        isOpen={isOpen}
        onClose={onClose}
        title={title}
        onReset={onReset}
        isResetDisabled={isResetDisabled}
        isResetInFooter={kind === "view"}
        submitLabel={kind === "view" ? "완료" : `결과 ${resultCount}개 보기`}
      >
        {children}
      </BottomSheet>
    );
  }

  return (
    <Popover
      isOpen={isOpen}
      onClose={onClose}
      anchorRef={anchorRef}
      title={title}
      width={width}
      align="end"
      gap={8}
    >
      <div className="-m-1">{children}</div>
    </Popover>
  );
}
