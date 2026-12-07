"use client";

import { useRef, useState } from "react";

import {
  FilterLayer,
  ToolLayer,
  ViewPanel,
  ViewRow,
  ViewSwitchRow,
  type FilterCategory,
  type FilterDraft,
} from "@/components/ui/FilterPanel";
import { CalendarIcon, ColorIcon, TagIcon } from "@/components/ui/icon";
import {
  AppliedFilters,
  FilterButton,
  MobileSearchRow,
  SearchButton,
  ViewButton,
  type AppliedFilter,
} from "@/components/ui/ListToolbar";
import SearchField from "@/components/ui/SearchField";
import Segmented from "@/components/ui/Segmented";
import Select from "@/components/ui/Select";

import {
  PROJECT_SORT_LABEL,
  PROJECT_STATUS_OPTIONS,
  selectProjects,
  type ProjectListQuery,
  type ProjectSort,
} from "@/features/projects/list/projectListModel";

import { cn } from "@/lib/cn";
import { PROJECT_COLOR_KEYS, PROJECT_PALETTE, projectColorVar } from "@/lib/projectPalette";

import type { ProjectListItem } from "@/features/projects/types/project";

export type ProjectViewMode = "card" | "list";

type ProjectToolbarProps = {
  query: ProjectListQuery;
  onChange: (next: Partial<ProjectListQuery>) => void;
  counts: Record<ProjectListQuery["status"] | "late", number>;
  view: ProjectViewMode;
  onViewChange: (view: ProjectViewMode) => void;
  /** 필터 분류 숫자를 셀 프로젝트 (탭 범위) */
  projects: ProjectListItem[];
  /** 지금 조건으로 보이는 개수 (시트 「결과 n개 보기」) */
  resultCount: number;
  /** 프로젝트가 0개라 거를 것이 없다. 모든 칸을 못 누르게 한다 (자리 · 높이는 그대로) */
  disabled?: boolean;
};

const SORT_OPTIONS = (["updated", "due", "name"] as ProjectSort[]).map((sort) => ({
  value: sort,
  label: PROJECT_SORT_LABEL[sort],
}));

const VIEW_OPTIONS: { value: ProjectViewMode; label: string }[] = [
  { value: "card", label: "카드" },
  { value: "list", label: "목록" },
];

/**
 * 프로젝트 목록 도구 줄 (보드 01 · 01p · 01j · CHANGES-1201 M-1 · M-2).
 * 웹: 왼쪽 상태 칸(숫자) · 오른쪽 검색 240 · [필터 n] · [보기] + 아래 칩 줄.
 * 태블릿 · 모바일: 상태 칸(가로 스크롤) · 오른쪽 아이콘 36 [필터] [보기] → 태블릿 팝오버 · 모바일 바텀시트.
 * 필터 = 태그 · 마감 · 색 (2단계), 보기 = 보기 방식 · 정렬 · 완료 항목 숨기기.
 */
export default function ProjectToolbar({
  query,
  onChange,
  counts,
  view,
  onViewChange,
  projects,
  resultCount,
  disabled = false,
}: ProjectToolbarProps) {
  const filterRef = useRef<HTMLButtonElement>(null);
  const viewRef = useRef<HTMLButtonElement>(null);
  const [panel, setPanel] = useState<"filter" | "view" | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const allTags = [...new Set(projects.flatMap((project) => project.tags))];
  const categories: FilterCategory[] = [
    {
      key: "tag",
      label: "태그",
      icon: <TagIcon size={16} aria-hidden />,
      options: allTags.map((tag) => ({
        value: tag,
        label: tag,
        count: projects.filter((project) => project.tags.includes(tag)).length,
      })),
      selected: query.tags,
      onChange: (tags) => onChange({ tags }),
    },
    {
      key: "due",
      label: "마감",
      icon: <CalendarIcon size={16} aria-hidden />,
      // 마감 값은 지금 있는 「마감 지남」 하나 (나머지 값은 정할 것)
      options: [{ value: "late", label: "마감 지남", count: counts.late }],
      selected: query.lateOnly ? ["late"] : [],
      onChange: (values) => onChange({ lateOnly: values.includes("late") }),
    },
    {
      key: "color",
      label: "색",
      icon: <ColorIcon size={16} aria-hidden />,
      options: PROJECT_COLOR_KEYS.filter((key) =>
        projects.some((project) => project.color === key),
      ).map((key) => ({
        value: key,
        label: PROJECT_PALETTE[key].label,
        count: projects.filter((project) => project.color === key).length,
        leading: (
          <span
            aria-hidden
            className="size-2.5 shrink-0 rounded-full"
            style={{ background: projectColorVar(key) }}
          />
        ),
      })),
      selected: query.colors,
      onChange: (colors) => onChange({ colors }),
    },
  ];
  // 모바일 시트의 [결과 n개 보기] — 적용 전 값으로 걸렀을 때의 수
  const countWith = (draft: FilterDraft) =>
    selectProjects(projects, {
      ...query,
      tags: draft.tag ?? [],
      lateOnly: (draft.due ?? []).includes("late"),
      colors: draft.color ?? [],
    }).length;
  const applied: AppliedFilter[] = categories.flatMap((category) =>
    category.selected.map((value) => {
      const option = category.options.find((item) => item.value === value);
      return {
        key: `${category.key}-${value}`,
        label: `${category.label}: ${option?.label ?? value}`,
        name: `${category.label} ${option?.label ?? value}`,
        onRemove: () => category.onChange(category.selected.filter((item) => item !== value)),
      };
    }),
  );
  const resetFilter = () => onChange({ lateOnly: false, tags: [], colors: [] });
  const isViewDefault = view === "card" && query.sort === "updated" && !query.hideDone;
  const resetView = () => {
    onViewChange("card");
    onChange({ sort: "updated", hideDone: false });
  };

  const statusItems = PROJECT_STATUS_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    count: counts[option.value],
  }));

  return (
    <>
      {/* 1024–1279: 한 줄에 안 들어가 두 줄 — 맨 위 검색(폭 가득) · 아래 상태 칩 / 필터 · 보기, 줄 사이 12 (Layout 「도구 줄」 · 보드 01r) */}
      {/* 모바일: [검색]을 누르면 도구 줄 자리가 검색 칸 + [취소] (FX-M-05) */}
      {isSearchOpen ? (
        <MobileSearchRow
          value={query.keyword}
          onChange={(keyword) => onChange({ keyword })}
          placeholder="프로젝트 검색"
          resultCount={resultCount}
          onCancel={() => {
            onChange({ keyword: "" });
            setIsSearchOpen(false);
          }}
        />
      ) : null}
      <div
        className={cn(
          "flex items-center gap-2 lg:max-xl:flex-wrap lg:max-xl:gap-y-3",
          isSearchOpen && "max-md:hidden",
        )}
      >
        {/* 상태 칸: 태블릿 · 모바일은 가로 스크롤 (칸이 모두 비활성이면 스크롤 칸이 Tab 초점을 받지 않게) */}
        <div
          tabIndex={disabled ? -1 : undefined}
          className="min-w-0 flex-1 max-lg:-ml-4 max-lg:[scrollbar-width:none] max-lg:overflow-x-auto max-lg:pl-4 md:max-lg:-ml-6 md:max-lg:pl-6 max-lg:[&::-webkit-scrollbar]:hidden"
        >
          <Segmented
            label="상태"
            value={query.status}
            onChange={(status) => onChange({ status })}
            items={statusItems}
            disabled={disabled}
          />
        </div>
        <div className="w-60 min-w-0 max-lg:hidden lg:max-xl:order-first lg:max-xl:w-full">
          <SearchField
            value={query.keyword}
            onChange={(keyword) => onChange({ keyword })}
            placeholder="프로젝트 검색"
            ariaLabel="프로젝트 검색"
            disabled={disabled}
          />
        </div>
        <SearchButton
          label="프로젝트 검색"
          disabled={disabled}
          onClick={() => setIsSearchOpen(true)}
        />
        <FilterButton
          ref={filterRef}
          count={applied.length}
          isOpen={panel === "filter"}
          disabled={disabled}
          onClick={() => setPanel(panel === "filter" ? null : "filter")}
        />
        <ViewButton
          ref={viewRef}
          isOpen={panel === "view"}
          disabled={disabled}
          onClick={() => setPanel(panel === "view" ? null : "view")}
        />
      </div>
      <AppliedFilters items={applied} onReset={resetFilter} />

      <FilterLayer
        isOpen={panel === "filter"}
        onClose={() => setPanel(null)}
        anchorRef={filterRef}
        categories={categories}
        countWith={countWith}
      />
      <ToolLayer
        isOpen={panel === "view"}
        onClose={() => setPanel(null)}
        anchorRef={viewRef}
        title="보기"
        width={280}
        kind="view"
        resultCount={resultCount}
        onReset={resetView}
        isResetDisabled={isViewDefault}
      >
        <ViewPanel onReset={resetView} isDefault={isViewDefault}>
          {/* 보드 01-j에는 없지만 지금 있는 카드 · 목록 전환을 남겨 둔다 (정할 것) */}
          <ViewRow label="보기 방식">
            <Select
              size="sm"
              label="보기 방식"
              value={view}
              onChange={onViewChange}
              options={VIEW_OPTIONS}
            />
          </ViewRow>
          <ViewRow label="정렬">
            <Select
              size="sm"
              label="정렬"
              value={query.sort}
              onChange={(sort) => onChange({ sort })}
              options={SORT_OPTIONS}
            />
          </ViewRow>
          <ViewSwitchRow
            label="완료 항목 숨기기"
            checked={query.hideDone}
            onChange={(hideDone) => onChange({ hideDone })}
          />
        </ViewPanel>
      </ToolLayer>
    </>
  );
}
