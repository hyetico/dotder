"use client";

import { createContext, useContext, useId, useState, type ReactNode, type RefObject } from "react";

import BottomSheet from "@/components/ui/BottomSheet";
import Button from "@/components/ui/Button";
import Checkbox from "@/components/ui/Checkbox";
import { BackIcon, CheckIcon, CloseIcon, ForwardIcon, SearchIcon } from "@/components/ui/icon";
import Popover from "@/components/ui/Popover";
import SearchField from "@/components/ui/SearchField";
import Select from "@/components/ui/Select";
import Switch from "@/components/ui/Switch";
import { useIsMobile } from "@/components/ui/useLayer";

import { cn } from "@/lib/cn";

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
  "kit-focus flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-[var(--radius-xs)] px-3 text-left text-sm transition-colors duration-120 hover:bg-[var(--s3)]";
// 모바일 시트: 줄 52 · 글자 16 (Layout ② 「바텀시트」 필터 · 보기 시트)
const sheetRowClassName =
  "kit-focus flex min-h-13 w-full cursor-pointer items-center gap-3 px-2 text-left text-base";
// 7줄이 넘을 때 아래 24 흐림 (끝까지 내리면 지움)
const fadeClassName =
  "[mask-image:linear-gradient(to_bottom,black_calc(100%-var(--spacing)*6),transparent)]";

/** 시트에서 고른 값 · 고르기 전 값 묶음. 분류 key → 고른 값 */
export type FilterDraft = Record<string, string[]>;

function SearchRow({
  value,
  onChange,
  placeholder,
  isSheet,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  isSheet: boolean;
}) {
  // 시트는 테두리 있는 검색 칸 40 · 글자 16 (CMP-Search · FX-M-04 · 05)
  if (isSheet) {
    return (
      <div className="shrink-0 px-2 pb-2">
        <SearchField
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          ariaLabel={placeholder}
          size="md"
          isClearable
          className="[&_input]:text-base"
        />
      </div>
    );
  }

  return (
    <label className="flex h-10 shrink-0 items-center gap-2 border-b border-[var(--divider)] pr-2 pl-4 text-sm">
      <SearchIcon size={16} aria-hidden className="shrink-0 text-[var(--t3)]" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="kit-input min-w-0 flex-1 bg-transparent outline-none placeholder:text-[var(--t3)]"
      />
      {/* 쓴 글은 ✕로 지움 (Guide ④ 「검색」) */}
      {value ? (
        <Button
          variant="ghost"
          size="xs"
          iconOnly
          aria-label="검색어 지우기"
          onClick={() => onChange("")}
        >
          <CloseIcon size={16} aria-hidden />
        </Button>
      ) : null}
    </label>
  );
}

/** 맞는 글자를 굵게 (통합 검색과 같은 강조) */
function Highlight({ text, words }: { text: string; words: string }) {
  const index = words ? text.toLowerCase().indexOf(words) : -1;

  if (index < 0) {
    return <>{text}</>;
  }

  return (
    <>
      {text.slice(0, index)}
      <b className="font-bold">{text.slice(index, index + words.length)}</b>
      {text.slice(index + words.length)}
    </>
  );
}

/** 맞는 게 없을 때 한 줄 (Guide ④ 「검색」 · FX-W-05 ⑨) */
function NoMatch({ query }: { query: string }) {
  return (
    <div className="flex flex-col items-center gap-1 px-4 py-6 text-center">
      <SearchIcon size={18} aria-hidden className="mb-1 text-[var(--t3)]" />
      <span className="text-sm">‘{query}’에 맞는 항목이 없어요</span>
      <span className="text-xs text-[var(--t3)]">다른 말로 찾아 보세요</span>
    </div>
  );
}

function OptionRow({
  option,
  checked,
  onToggle,
  words,
  isSheet,
}: {
  option: FilterOption;
  checked: boolean;
  onToggle: () => void;
  words: string;
  isSheet: boolean;
}) {
  return (
    <label className={isSheet ? sheetRowClassName : rowClassName}>
      <Checkbox
        checked={checked}
        onChange={onToggle}
        label={option.label}
        size={isSheet ? "lg" : "md"}
      />
      {option.leading}
      <span className="min-w-0 flex-1 truncate">
        <Highlight text={option.label} words={words} />
      </span>
      {option.count != null ? (
        <span className={cn("text-[var(--t3)] tabular-nums", isSheet ? "text-sm" : "text-xs")}>
          {option.count}
        </span>
      ) : null}
    </label>
  );
}

const toggleValue = (category: FilterCategory, value: string) =>
  category.onChange(
    category.selected.includes(value)
      ? category.selected.filter((item) => item !== value)
      : [...category.selected, value],
  );

type FilterPanelProps = {
  categories: FilterCategory[];
  /** 지금 연 분류. 넘기면 바깥(시트 머리 ‹)이 단계를 맡는다 */
  activeKey?: string | null;
  onActiveKeyChange?: (key: string | null) => void;
  /** 모바일 시트 안 (머리 · 바닥은 시트가 그린다) */
  isSheet?: boolean;
};

/**
 * 필터 2단계 안쪽 (보드 PR-LW-10c · 10d · CHANGES-1201 M-2).
 * 틀은 보기 창과 같다: 너비 280 · 머리 48(제목 16) · 검색 40 · 줄 36 · 시작선 16 · 바닥 40 (Guide ④ · CMP-Popover · M-012).
 * ① 머리 「필터」(초기화 없음) · 「필터…」 검색 + 분류 줄(아이콘 16 · 이름 · 고른 개수 배지 · ›).
 *    「필터…」에 쓰면 분류를 건너뛰고 모든 분류의 값에서 찾는다 — 분류 이름(12 회색)으로 묶고 맞는 글자 굵게 · 바로 체크.
 * ② ‹ 분류 이름 / 그 분류 안 검색 / 고른 것 위 · 체크 · 7줄 보이고 아래 흐림 + 스크롤 / 바닥 「n / 전체 · 지우기」(그 분류만 비움).
 * 맞는 게 없으면 「‘○○’에 맞는 항목이 없어요 · 다른 말로 찾아 보세요」.
 * `isSheet`(모바일)는 줄 52 · 글자 16 · 줄 사이 선 · 체크 20 · 테두리 검색 칸 40 · 분류 목록 맨 아래 「n / 전체 선택」 40.
 * 열고 닫기 · 적용은 `FilterLayer`가 맡는다.
 *
 * @example
 * <FilterPanel categories={[{ key: "priority", label: "우선순위", icon: <PriorityIcon size={16} />, options, selected, onChange }]} />
 */
export function FilterPanel({
  categories,
  activeKey: controlledKey,
  onActiveKeyChange,
  isSheet = false,
}: FilterPanelProps) {
  const [ownKey, setOwnKey] = useState<string | null>(null);
  const activeKey = controlledKey !== undefined ? controlledKey : ownKey;
  const setActiveKey = onActiveKeyChange ?? setOwnKey;
  const [query, setQuery] = useState("");
  const [innerQuery, setInnerQuery] = useState("");
  // 7줄 아래가 더 있으면 끝을 흐리게 (끝까지 내리면 지움)
  const [isListEnd, setIsListEnd] = useState(false);
  // 분류를 바꾸면(‹ 포함) 안쪽 검색 · 흐림을 처음으로
  const [shownKey, setShownKey] = useState(activeKey);
  if (shownKey !== activeKey) {
    setShownKey(activeKey);
    setInnerQuery("");
    setIsListEnd(false);
  }
  const active = categories.find((category) => category.key === activeKey);
  const row = isSheet ? sheetRowClassName : rowClassName;

  if (active) {
    const words = innerQuery.trim().toLowerCase();
    const match = (option: FilterOption) => !words || option.label.toLowerCase().includes(words);
    const picked = active.options.filter(
      (option) => active.selected.includes(option.value) && match(option),
    );
    const rest = active.options.filter(
      (option) => !active.selected.includes(option.value) && match(option),
    );
    const isLong = picked.length + rest.length > 7;
    const optionRow = (option: FilterOption) => (
      <OptionRow
        key={option.value}
        option={option}
        checked={active.selected.includes(option.value)}
        onToggle={() => toggleValue(active, option.value)}
        words={words}
        isSheet={isSheet}
      />
    );

    return (
      <div className="flex flex-col">
        {isSheet ? null : (
          <div className="flex h-12 shrink-0 items-center gap-1 pr-2 pl-2">
            <Button
              variant="ghost"
              size="xs"
              iconOnly
              aria-label="뒤로"
              onClick={() => setActiveKey(null)}
            >
              <BackIcon size={16} aria-hidden />
            </Button>
            <strong className="min-w-0 flex-1 truncate text-base font-semibold">
              {active.label}
            </strong>
          </div>
        )}
        <SearchRow
          value={innerQuery}
          onChange={setInnerQuery}
          placeholder={`${active.label} 검색`}
          isSheet={isSheet}
        />
        {picked.length + rest.length === 0 ? (
          <NoMatch query={innerQuery.trim()} />
        ) : (
          // 7줄이 보이고 아래 흐림 24 + 스크롤 (웹 36 · 시트 52)
          <div
            onScroll={(event) => {
              const list = event.currentTarget;
              setIsListEnd(list.scrollTop + list.clientHeight >= list.scrollHeight - 1);
            }}
            className={cn(
              "flex flex-col overflow-y-auto [&>*]:shrink-0",
              isSheet ? "max-h-91 divide-y divide-[var(--divider)]" : "max-h-63 p-1",
              isLong && !isListEnd && fadeClassName,
            )}
          >
            {picked.map(optionRow)}
            {!isSheet && picked.length > 0 && rest.length > 0 ? (
              <span aria-hidden className="my-1 h-px bg-[var(--divider)]" />
            ) : null}
            {rest.map(optionRow)}
          </div>
        )}
        {isSheet ? (
          // 목록 맨 아래 「n / 전체 선택」 40 (웹 바닥 「n / 전체」와 같은 수 · 비우기는 시트 바닥 [지우기])
          <div className="flex h-10 shrink-0 items-center border-t border-[var(--divider)] px-2 text-sm text-[var(--t3)] tabular-nums">
            {active.selected.length} / {active.options.length} 선택
          </div>
        ) : (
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
        )}
      </div>
    );
  }

  const words = query.trim().toLowerCase();
  // 쓰면 분류를 건너뛰고 모든 분류의 값에서 찾는다
  const groups = words
    ? categories
        .map((category) => ({
          category,
          options: category.options.filter((option) => option.label.toLowerCase().includes(words)),
        }))
        .filter((group) => group.options.length > 0)
    : [];

  return (
    <div className="flex flex-col">
      {isSheet ? null : (
        <div className="flex h-12 shrink-0 items-center px-4">
          <strong className="text-base font-semibold">필터</strong>
        </div>
      )}
      <SearchRow value={query} onChange={setQuery} placeholder="필터…" isSheet={isSheet} />
      {words && groups.length === 0 ? (
        <NoMatch query={query.trim()} />
      ) : (
        <div
          className={cn(
            "flex flex-col",
            isSheet ? "[&>*+*]:border-t [&>*+*]:border-[var(--divider)]" : "p-1",
          )}
        >
          {words
            ? groups.map(({ category, options }) => (
                <div
                  key={category.key}
                  className={cn(
                    "flex flex-col",
                    isSheet && "[&>label+label]:border-t [&>label+label]:border-[var(--divider)]",
                  )}
                >
                  <span
                    className={cn(
                      "text-xs text-[var(--t3)]",
                      isSheet ? "px-2 pt-3 pb-1" : "px-3 pt-2 pb-1",
                    )}
                  >
                    {category.label}
                  </span>
                  {options.map((option) => (
                    <OptionRow
                      key={option.value}
                      option={option}
                      checked={category.selected.includes(option.value)}
                      onToggle={() => toggleValue(category, option.value)}
                      words={words}
                      isSheet={isSheet}
                    />
                  ))}
                </div>
              ))
            : categories.map((category) => (
                <button
                  key={category.key}
                  type="button"
                  onClick={() => setActiveKey(category.key)}
                  className={row}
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
        </div>
      )}
    </div>
  );
}

const draftOf = (categories: FilterCategory[]): FilterDraft =>
  Object.fromEntries(categories.map((category) => [category.key, category.selected]));

/**
 * 필터를 여는 자리 (Guide ④ 「필터 · 보기 공통 규칙」 기기별 · FX-M-04 · 05).
 * 웹 · 태블릿: 버튼 아래 8 팝오버 280 · 고르면 바로 적용.
 * 모바일(767 이하): 바텀시트 — 고른 값은 시트 안에만 두고 [결과 n개 보기]를 눌러야 적용, ✕ · 바깥 · Esc는 버림.
 * 머리 「필터」 → 분류를 열면 「‹ 분류」 · 바닥 [지우기](첫 시트 = 모두 비우기 · 분류 시트 = 그 분류만) [결과 n개 보기].
 *
 * @example
 * <FilterLayer isOpen={open} onClose={close} anchorRef={filterRef} categories={categories} countWith={(draft) => pick(draft).length} />
 */
export function FilterLayer({
  isOpen,
  onClose,
  anchorRef,
  categories,
  countWith,
}: {
  isOpen: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
  categories: FilterCategory[];
  /** 시트에서 고른 값(아직 적용 전)으로 걸렀을 때의 결과 수 — 바닥 [결과 n개 보기] */
  countWith: (draft: FilterDraft) => number;
}) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <FilterSheet
        isOpen={isOpen}
        onClose={onClose}
        categories={categories}
        countWith={countWith}
      />
    );
  }

  return (
    <Popover
      isOpen={isOpen}
      onClose={onClose}
      anchorRef={anchorRef}
      title="필터"
      width={280}
      align="end"
      gap={8}
    >
      <div className="-m-1">
        <FilterPanel categories={categories} />
      </div>
    </Popover>
  );
}

function FilterSheet({
  isOpen,
  onClose,
  categories,
  countWith,
}: {
  isOpen: boolean;
  onClose: () => void;
  categories: FilterCategory[];
  countWith: (draft: FilterDraft) => number;
}) {
  const [draft, setDraft] = useState<FilterDraft>({});
  const [activeKey, setActiveKey] = useState<string | null>(null);
  // 열 때마다 지금 적용된 값에서 다시 시작 (닫을 때 고른 것은 버림)
  const [wasOpen, setWasOpen] = useState(false);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setDraft(draftOf(categories));
      setActiveKey(null);
    }
  }
  const drafted: FilterCategory[] = categories.map((category) => ({
    ...category,
    selected: draft[category.key] ?? category.selected,
    onChange: (values) => setDraft((current) => ({ ...current, [category.key]: values })),
  }));
  const active = drafted.find((category) => category.key === activeKey);
  const clearTargets = active ? [active] : drafted;

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={active?.label ?? "필터"}
      onBack={active ? () => setActiveKey(null) : undefined}
      resetLabel="지우기"
      onReset={() =>
        setDraft((current) => ({
          ...current,
          ...Object.fromEntries(clearTargets.map((category) => [category.key, []])),
        }))
      }
      isResetDisabled={clearTargets.every((category) => category.selected.length === 0)}
      submitLabel={`결과 ${countWith(draftOf(drafted))}개 보기`}
      onSubmit={() => {
        drafted.forEach((category, index) => {
          if (category.selected.join() !== categories[index].selected.join()) {
            categories[index].onChange(category.selected);
          }
        });
        onClose();
      }}
    >
      <FilterPanel
        categories={drafted}
        activeKey={activeKey}
        onActiveKeyChange={setActiveKey}
        isSheet
      />
    </BottomSheet>
  );
}

type ViewSub = {
  title: string;
  value: string;
  options: { value: string; label: string }[];
  onPick: (value: string) => void;
};

// 모바일 보기 시트 안이면 「값 ›」 줄을 누를 때 같은 시트 안 목록을 연다 (없으면 웹 · 태블릿 팝오버)
const ViewSheetContext = createContext<((sub: ViewSub) => void) | null>(null);

/**
 * 보기 팝오버 안쪽 (보드 PR-LW-10e · 01j · 04d · 09e · CHANGES-1201 M-2).
 * 머리 48 「보기 · 초기화」 + 줄 36(이름 + 고르기 148). 줄은 `ViewSelectRow` · `ViewSwitchRow`로 넣는다.
 * 모바일 시트에서는 머리를 숨기고(시트 머리 「보기」 · 바닥 [초기화] [완료]) 줄 52 · 줄 사이 선.
 *
 * @example
 * <ViewPanel onReset={reset} isDefault={isDefault}><ViewSelectRow label="정렬" value={sort} onChange={setSort} options={SORT_OPTIONS} /></ViewPanel>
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
  const isSheet = useContext(ViewSheetContext) != null;

  return (
    <div className="flex flex-col">
      {isSheet ? null : (
        <div className="flex h-12 shrink-0 items-center pr-2 pl-4">
          <strong className="flex-1 text-base font-semibold">보기</strong>
          <Button variant="ghost" size="xs" disabled={isDefault} onClick={onReset}>
            초기화
          </Button>
        </div>
      )}
      <div
        className={cn(
          "flex flex-col",
          isSheet ? "[&>*+*]:border-t [&>*+*]:border-[var(--divider)]" : "py-1",
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** 보기 팝오버 한 줄: 왼쪽 이름 · 오른쪽 내용 (보드 PR-LW-10e). 고르기 줄은 `ViewSelectRow`를 쓴다 */
export function ViewRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-9 items-center gap-3 px-4 text-sm">
      <span className="flex-1">{label}</span>
      {children}
    </div>
  );
}

/**
 * 보기 창 고르기 줄 (Guide ④ 「보기 창」). 웹 · 태블릿은 이름 + 선택 칸 148(▾ · 바로 아래 ✓ 메뉴),
 * 모바일 시트는 「이름 … 값 ›」 52 — 누르면 같은 시트 안 목록(‹ 이름 · 줄 52 · ✓) → 고르면 바로 적용하고 돌아간다.
 *
 * @example
 * <ViewSelectRow label="정렬" value={sort} onChange={setSort} options={SORT_OPTIONS} />
 */
export function ViewSelectRow<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
}) {
  const openList = useContext(ViewSheetContext);

  if (openList) {
    return (
      <button
        type="button"
        onClick={() =>
          openList({ title: label, value, options, onPick: (next) => onChange(next as T) })
        }
        className={sheetRowClassName}
      >
        <span className="flex-1">{label}</span>
        <span className="min-w-0 truncate text-[var(--t3)]">
          {options.find((option) => option.value === value)?.label}
        </span>
        <ForwardIcon size={16} aria-hidden className="-ml-2 shrink-0 text-[var(--t3)]" />
      </button>
    );
  }

  return (
    <ViewRow label={label}>
      <Select size="sm" label={label} value={value} onChange={onChange} options={options} />
    </ViewRow>
  );
}

/** 보기 창 스위치 줄: 「완료 항목 숨기기」 (보드 PR-LW-10e · 모바일 시트는 줄 52 · 스위치 44 × 24) */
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
  const isSheet = useContext(ViewSheetContext) != null;

  return (
    <div
      className={cn(
        "flex items-center gap-3",
        isSheet ? "min-h-13 px-2 text-base" : "min-h-9 px-4 text-sm",
      )}
    >
      <span id={labelId} className="flex-1">
        {label}
      </span>
      <Switch
        checked={checked}
        onChange={onChange}
        labelledBy={labelId}
        size={isSheet ? "lg" : "md"}
      />
    </div>
  );
}

/** 모바일 보기 시트 안 고르는 목록: 줄 52 · 고른 것에 ✓ */
function ViewSubList({ sub, onDone }: { sub: ViewSub; onDone: () => void }) {
  return (
    <div className="flex flex-col [&>*+*]:border-t [&>*+*]:border-[var(--divider)]">
      {sub.options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === sub.value}
          onClick={() => {
            sub.onPick(option.value);
            onDone();
          }}
          className={sheetRowClassName}
        >
          <span className="flex-1">{option.label}</span>
          {option.value === sub.value ? (
            <CheckIcon size={18} aria-hidden className="shrink-0 text-[var(--primary)]" />
          ) : null}
        </button>
      ))}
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
  // 보기 시트에서 「값 ›」을 눌러 연 목록 (닫으면 처음으로)
  const [sub, setSub] = useState<ViewSub | null>(null);
  if (!isOpen && sub) {
    setSub(null);
  }

  if (isMobile) {
    return (
      <BottomSheet
        isOpen={isOpen}
        onClose={onClose}
        title={sub?.title ?? title}
        onBack={sub ? () => setSub(null) : undefined}
        onReset={onReset}
        isResetDisabled={isResetDisabled}
        resetLabel={kind === "view" ? "초기화" : "지우기"}
        submitLabel={kind === "view" ? "완료" : `결과 ${resultCount}개 보기`}
      >
        {sub ? (
          <ViewSubList sub={sub} onDone={() => setSub(null)} />
        ) : (
          <ViewSheetContext.Provider value={setSub}>{children}</ViewSheetContext.Provider>
        )}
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
