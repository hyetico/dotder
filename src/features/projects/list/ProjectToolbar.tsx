"use client";

import { useId, useRef, useState } from "react";

import Button from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import Drawer from "@/components/ui/Drawer";
import { Funnel } from "@/components/ui/icon";
import {
  AppliedFilters,
  FilterButton,
  FilterFooter,
  FilterSwitchRow,
  ViewButton,
  type AppliedFilter,
} from "@/components/ui/ListToolbar";
import { MenuHeader, MenuSeparator, PickRow } from "@/components/ui/Menu";
import Popover from "@/components/ui/Popover";
import SearchField from "@/components/ui/SearchField";
import Segmented from "@/components/ui/Segmented";
import Switch from "@/components/ui/Switch";

import {
  PROJECT_SORT_LABEL,
  PROJECT_STATUS_OPTIONS,
  type ProjectListQuery,
  type ProjectSort,
} from "@/features/projects/list/projectListModel";

export type ProjectViewMode = "card" | "list";

type ProjectToolbarProps = {
  query: ProjectListQuery;
  onChange: (next: Partial<ProjectListQuery>) => void;
  counts: Record<ProjectListQuery["status"] | "late", number>;
  view: ProjectViewMode;
  onViewChange: (view: ProjectViewMode) => void;
  /** 필터 시트의 태그 (프로젝트 태그 모음) */
  allTags: string[];
  /** 지금 조건으로 보이는 개수 (시트 「프로젝트 N개 보기」) */
  resultCount: number;
  /** 프로젝트가 0개라 거를 것이 없다. 모든 칸을 못 누르게 한다 (자리 · 높이는 그대로) */
  disabled?: boolean;
};

const SORTS: ProjectSort[] = ["updated", "due", "name"];

const VIEWS: { value: ProjectViewMode; label: string }[] = [
  { value: "card", label: "카드" },
  { value: "list", label: "목록" },
];

/**
 * 프로젝트 목록 도구 줄 (보드 01 · 01p · 01j · M 01-d).
 * 웹: 상태 칸(숫자) · 오른쪽 검색 240 · [필터 n](마감 지남만) · [보기](보기 방식 · 정렬) + 아래 「적용된 필터」 칩 줄.
 * 태블릿 · 모바일: 상태 칸(가로 스크롤) + 필터 버튼 → 필터 시트(상태 · 마감 지난 것만 · 태그 · 정렬).
 */
export default function ProjectToolbar({
  query,
  onChange,
  counts,
  view,
  onViewChange,
  allTags,
  resultCount,
  disabled = false,
}: ProjectToolbarProps) {
  const filterRef = useRef<HTMLButtonElement>(null);
  const viewRef = useRef<HTMLButtonElement>(null);
  const [panel, setPanel] = useState<"filter" | "view" | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const lateLabelId = useId();

  // 필터 = 조건(마감 지남만 · 태그). 상태 칸 · 정렬 · 보기 방식은 따로 (docs/04 툴바 규칙)
  const resetFilter = () => onChange({ lateOnly: false, tags: [] });
  const applied: AppliedFilter[] = [
    ...(query.lateOnly
      ? [
          {
            key: "late",
            label: "마감 지남만",
            name: "마감 지남만",
            onRemove: () => onChange({ lateOnly: false }),
          },
        ]
      : []),
    // 태그는 태블릿 · 모바일 필터 시트에서만 고르지만, 켜져 있으면 웹에서도 칩으로 보인다
    ...query.tags.map((tag) => ({
      key: `tag-${tag}`,
      label: `태그: ${tag}`,
      name: `태그 ${tag}`,
      onRemove: () => onChange({ tags: query.tags.filter((item) => item !== tag) }),
    })),
  ];

  const statusItems = PROJECT_STATUS_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    count: counts[option.value],
  }));

  return (
    <>
      {/* 웹 막대 (보드 01 · 01p · 01j): 왼쪽 상태 칸 / 오른쪽 검색 240 · [필터 n] · [보기] · 사이 8 */}
      <div className="flex items-center gap-2 max-lg:hidden">
        <Segmented
          label="상태"
          value={query.status}
          onChange={(status) => onChange({ status })}
          items={statusItems}
          disabled={disabled}
        />
        <div className="ml-auto w-60 min-w-0">
          <SearchField
            value={query.keyword}
            onChange={(keyword) => onChange({ keyword })}
            placeholder="프로젝트 검색"
            ariaLabel="프로젝트 검색"
            disabled={disabled}
          />
        </div>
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
      <AppliedFilters items={applied} onReset={resetFilter} className="max-lg:hidden" />
      <Popover
        isOpen={panel === "filter"}
        onClose={() => setPanel(null)}
        anchorRef={filterRef}
        title="필터"
        width={280}
        align="end"
      >
        <MenuHeader>조건</MenuHeader>
        <FilterSwitchRow
          label="마감 지남만"
          count={counts.late}
          checked={query.lateOnly}
          onChange={(lateOnly) => onChange({ lateOnly })}
        />
        <MenuSeparator />
        <FilterFooter resultCount={resultCount} onReset={resetFilter} />
      </Popover>
      <Popover
        isOpen={panel === "view"}
        onClose={() => setPanel(null)}
        anchorRef={viewRef}
        title="보기"
        width={220}
        align="end"
        role="listbox"
      >
        <MenuHeader>보기 방식</MenuHeader>
        {VIEWS.map((item) => (
          <PickRow
            key={item.value}
            selected={view === item.value}
            onSelect={() => {
              onViewChange(item.value);
              setPanel(null);
            }}
          >
            {item.label}
          </PickRow>
        ))}
        <MenuSeparator />
        <MenuHeader>정렬</MenuHeader>
        {SORTS.map((sort) => (
          <PickRow
            key={sort}
            selected={query.sort === sort}
            onSelect={() => {
              onChange({ sort });
              setPanel(null);
            }}
          >
            {PROJECT_SORT_LABEL[sort]}
          </PickRow>
        ))}
      </Popover>

      <div className="flex items-center gap-2 lg:hidden">
        {/* 칸이 모두 비활성이면 스크롤 칸 자체가 Tab 초점을 받지 않게 */}
        <div
          tabIndex={disabled ? -1 : undefined}
          className="-mx-4 min-w-0 flex-1 [scrollbar-width:none] overflow-x-auto px-4 md:-mx-6 md:px-6 [&::-webkit-scrollbar]:hidden"
        >
          <Segmented
            label="상태"
            value={query.status}
            onChange={(status) => onChange({ status })}
            items={statusItems}
            disabled={disabled}
          />
        </div>
        <Button
          size="sm"
          iconOnly
          aria-label="필터"
          aria-disabled={disabled || undefined}
          onClick={() => setIsSheetOpen(true)}
        >
          <Funnel size={16} aria-hidden />
        </Button>
      </div>
      <Drawer
        isOpen={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
        title="필터"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() =>
                onChange({ status: "all", lateOnly: false, tags: [], sort: "updated" })
              }
            >
              초기화
            </Button>
            <Button variant="primary" onClick={() => setIsSheetOpen(false)}>
              프로젝트 {resultCount}개 보기
            </Button>
          </>
        }
      >
        <FilterGroup title="상태">
          {PROJECT_STATUS_OPTIONS.filter((option) => option.value !== "all").map((option) => (
            <Chip
              key={option.value}
              selected={query.status === option.value}
              onClick={() =>
                onChange({ status: query.status === option.value ? "all" : option.value })
              }
            >
              {option.label}
            </Chip>
          ))}
        </FilterGroup>
        <div className="flex h-12 items-center gap-3 border-y border-[var(--divider)] text-sm">
          <span id={lateLabelId} className="flex-1">
            마감 지난 것만
          </span>
          <Switch
            checked={query.lateOnly}
            onChange={(lateOnly) => onChange({ lateOnly })}
            labelledBy={lateLabelId}
          />
        </div>
        {allTags.length > 0 ? (
          <FilterGroup title="태그">
            {allTags.map((tag) => {
              const isOn = query.tags.includes(tag);

              return (
                <Chip
                  key={tag}
                  selected={isOn}
                  onClick={() =>
                    onChange({
                      tags: isOn ? query.tags.filter((item) => item !== tag) : [...query.tags, tag],
                    })
                  }
                >
                  {tag}
                </Chip>
              );
            })}
          </FilterGroup>
        ) : null}
        <FilterGroup title="정렬">
          {SORTS.map((sort) => (
            <Chip key={sort} selected={query.sort === sort} onClick={() => onChange({ sort })}>
              {PROJECT_SORT_LABEL[sort]}
            </Chip>
          ))}
        </FilterGroup>
      </Drawer>
    </>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <strong className="text-xs font-semibold">{title}</strong>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
