"use client";

import { Fragment, useId, useRef, useState, type ReactNode } from "react";

import AddedLabel from "@/components/ui/AddedLabel";
import Badge from "@/components/ui/Badge";
import { badgeDotClassName } from "@/components/ui/Badge";
import BottomSheet from "@/components/ui/BottomSheet";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Checkbox from "@/components/ui/Checkbox";
import { Chip, PickChip, Tag } from "@/components/ui/Chip";
import Coachmark from "@/components/ui/Coachmark";
import ColorSwatches from "@/components/ui/ColorSwatches";
import { DeleteConfirmDialog, DiscardConfirmDialog } from "@/components/ui/ConfirmDialog";
import DateField from "@/components/ui/DateField";
import Drawer from "@/components/ui/Drawer";
import EmptyState from "@/components/ui/EmptyState";
import Field from "@/components/ui/Field";
import {
  FilterLayer,
  FilterPanel,
  ViewPanel,
  ViewSelectRow,
  ViewSwitchRow,
} from "@/components/ui/FilterPanel";
import FloatingAddButton from "@/components/ui/FloatingAddButton";
import FolderCard, { FolderAddCard } from "@/components/ui/FolderCard";
import GoalMosaic from "@/components/ui/GoalMosaic";
import {
  ArchiveIcon,
  ChevronDownIcon,
  ChevronsUpDownIcon,
  DeadlineChangedIcon,
  OverviewIcon,
  PauseIcon,
  PlusIcon,
  ProjectIcon,
  SearchIcon,
  SidebarIcon,
  TaskIcon,
  WarningIcon,
} from "@/components/ui/icon";
import Kbd from "@/components/ui/Kbd";
import {
  AppliedFilters,
  FilterButton,
  MobileSearchRow,
  SearchButton,
  ViewButton,
} from "@/components/ui/ListToolbar";
import { MenuItem, MenuSeparator, MoreMenu, PickRow } from "@/components/ui/Menu";
import Modal from "@/components/ui/Modal";
import Mosaic from "@/components/ui/Mosaic";
import NoticeBand from "@/components/ui/NoticeBand";
import PageTitle from "@/components/ui/PageTitle";
import PeriodFields from "@/components/ui/PeriodFields";
import PillGroup from "@/components/ui/PillGroup";
import Pin from "@/components/ui/Pin";
import Popover from "@/components/ui/Popover";
import ProjectMarker from "@/components/ui/ProjectMarker";
import QuickAddInput from "@/components/ui/QuickAddInput";
import QuickAddSheet from "@/components/ui/QuickAddSheet";
import RadioDot from "@/components/ui/RadioDot";
import SearchField from "@/components/ui/SearchField";
import Segmented from "@/components/ui/Segmented";
import Select from "@/components/ui/Select";
import Switch from "@/components/ui/Switch";
import Tabs from "@/components/ui/Tabs";
import TagField from "@/components/ui/TagField";
import TagPicker from "@/components/ui/TagPicker";
import { TextArea, TextInput } from "@/components/ui/TextInput";
import { ToastProvider, useToast } from "@/components/ui/Toast";
import TourBanner from "@/components/ui/TourBanner";

import { BUTTON_LABEL, QUICK_ADD_PLACEHOLDER, TOAST_TEXT } from "@/content/ui";

import {
  DEFAULT_PROJECT_COLOR,
  PROJECT_COLOR_KEYS,
  PROJECT_PALETTE,
  type ProjectColorKey,
} from "@/lib/projectPalette";

// 견본에 쓰는 글은 프로토타입 문구 그대로 (projectForm · pmenu · toast)
const SAMPLE_DAYS = Array.from({ length: 140 }, (_, index) => ({
  date: new Date(Date.now() - index * 86400000).toISOString().slice(0, 10),
  count: (index * 7) % 5,
}));

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section data-kit={id} className="flex flex-col gap-3 border-t border-[var(--border)] pt-6">
      <h2 className="text-sm font-semibold text-[var(--t3)]">{title}</h2>
      <div className="flex flex-wrap items-start gap-3">{children}</div>
    </section>
  );
}

/**
 * 공통 컴포넌트 견본 (REBUILD 3-0 확인용, `/ui` · 개발 서버에서만). 라이트 · 다크를 오가며 보드 값과 잰다.
 */
export default function UiGallery() {
  return (
    <ToastProvider>
      <Gallery />
    </ToastProvider>
  );
}

function Gallery() {
  const toast = useToast();
  const nameId = useId();
  const descId = useId();
  const colorLabelId = useId();
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [query, setQuery] = useState("");
  const [seg, setSeg] = useState("all");
  const [view, setView] = useState("card");
  const [late, setLate] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [isQuickSheetOpen, setIsQuickSheetOpen] = useState(false);
  const [isFilterLayerOpen, setIsFilterLayerOpen] = useState(false);
  const filterLayerRef = useRef<HTMLButtonElement>(null);
  const [color, setColor] = useState<ProjectColorKey>(DEFAULT_PROJECT_COLOR);
  const [tags, setTags] = useState(["기획", "개발", "디자인"]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isPopOpen, setIsPopOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [picked, setPicked] = useState<number | null>(1);
  const panelRef = useRef<HTMLElement>(null);
  const popAnchorRef = useRef<HTMLButtonElement>(null);

  const switchTheme = (next: "light" | "dark") => {
    setTheme(next);
    document.documentElement.dataset.theme = next;
  };

  return (
    <main className="min-h-dvh bg-[var(--bg)] px-4 py-8 text-[var(--text)] md:px-10">
      <div className="mx-auto flex max-w-280 flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-semibold">공통 컴포넌트</h1>
          <Segmented
            label="테마"
            value={theme}
            onChange={switchTheme}
            items={[
              { value: "light", label: "라이트" },
              { value: "dark", label: "다크" },
            ]}
          />
        </header>

        <Section
          id="pagetitle"
          title="페이지 제목 · page 24 굵게 + 요약 14 --t2 · 오른쪽 끝 · display(시작 화면 · 404)"
        >
          <div className="flex w-full flex-col gap-6">
            <PageTitle summary="이 기기에만 저장돼요 (v1 · 로그인 없음)">설정</PageTitle>
            <PageTitle summary="정리 안 된 생각을 모아 두는 곳이에요. 필요하면 태스크나 목표로 바꿔요.">
              메모
            </PageTitle>
            <PageTitle
              aside={
                <Button variant="ghost" size="sm">
                  <ArchiveIcon size={16} aria-hidden />
                  보관함
                </Button>
              }
            >
              프로젝트
            </PageTitle>
            <PageTitle size="display" titleClassName="text-4xl tracking-[-0.035em] md:text-6xl">
              조각을 이어,
              <br />
              나의 기록으로
            </PageTitle>
          </div>
        </Section>

        <Section id="button" title="버튼 · lg 48/20 · md 40/16 · sm 36/12 · xs 28/8">
          {(["lg", "md", "sm", "xs"] as const).map((size) => (
            <div key={size} className="flex flex-wrap items-center gap-2">
              {(["primary", "secondary", "ghost", "secondaryDanger"] as const).map((variant) => (
                <Fragment key={variant}>
                  <Button variant={variant} size={size}>
                    <PlusIcon size={16} aria-hidden />
                    추가
                  </Button>
                  {/* 보조 위험: 되돌릴 수 있는 가벼운 삭제 (즐겨찾기 해제) */}
                  <Button variant={variant} size={size}>
                    {variant === "secondaryDanger" ? "빼기" : "취소"}
                  </Button>
                </Fragment>
              ))}
              <Button variant="danger" size={size}>
                삭제
              </Button>
              <Button variant="secondary" size={size} iconOnly aria-label="추가">
                <PlusIcon size={16} aria-hidden />
              </Button>
              <Button variant="primary" size={size} disabled>
                추가
              </Button>
            </div>
          ))}
          {/* 사이드바(바깥 바탕 --canvas) 안 고스트: 호버 · 창이 열린 동안 --nav-hover (접기 · ⇅ · 설정) */}
          <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] bg-[var(--canvas)] p-3">
            <Button variant="ghostNav" size="xs" iconOnly aria-label="사이드바 접기">
              <SidebarIcon size={16} aria-hidden />
            </Button>
            <Button
              variant="ghostNav"
              size="xs"
              iconOnly
              aria-label="메인 프로젝트 바꾸기"
              aria-haspopup="dialog"
              aria-expanded
            >
              <ChevronsUpDownIcon size={16} aria-hidden />
            </Button>
          </div>
        </Section>

        <Section id="input" title="입력칸 · 검색칸">
          <div className="flex w-90 max-w-full flex-col gap-6">
            <Field label="이름" htmlFor={nameId} required>
              <TextInput id={nameId} placeholder="프로젝트 이름 입력" maxLength={50} />
            </Field>
            <Field label="이름" required error="이름을 입력해 주세요.">
              <TextInput placeholder="프로젝트 이름 입력" invalid />
            </Field>
            <Field label="설명" htmlFor={descId}>
              <TextArea id={descId} placeholder="설명 입력" />
            </Field>
            <TextInput placeholder="프로젝트 이름 입력" disabled />
          </div>
          <div className="flex w-60 max-w-full flex-col gap-3">
            <SearchField
              value={query}
              onChange={setQuery}
              placeholder="프로젝트 검색"
              ariaLabel="프로젝트 검색"
            />
            <SearchField
              value={query}
              onChange={setQuery}
              placeholder="프로젝트 찾기"
              ariaLabel="프로젝트 찾기"
              size="md"
            />
          </div>
        </Section>

        <Section id="chip" title="칩 · 태그 · 세그먼트 · 탭 · 데이터 없음이면 비활성">
          <Segmented
            label="프로젝트 상태"
            value={seg}
            onChange={setSeg}
            items={[
              { value: "all", label: "전체", count: 15 },
              { value: "plan", label: "계획", count: 2 },
              { value: "active", label: "진행 중", count: 5 },
            ]}
          />
          {/* 칸 하나만 막힘 (메인 프로젝트 수정의 「계획」 · 「보류」) */}
          <Segmented
            label="칸 하나 막힘"
            value="active"
            onChange={() => undefined}
            items={[
              {
                value: "plan",
                label: "계획",
                disabled: true,
                disabledTip: "진행 중인 프로젝트는 계획으로 돌릴 수 없어요",
              },
              { value: "active", label: "진행 중" },
              {
                value: "hold",
                label: "보류",
                disabled: true,
                disabledTip: "메인 프로젝트는 보류할 수 없어요",
              },
            ]}
          />
          <Chip
            selected={late}
            onClick={() => setLate((value) => !value)}
            icon={<WarningIcon size={16} aria-hidden />}
            count={3}
          >
            마감 지남만
          </Chip>
          <Segmented
            label="보기 방식"
            value={view}
            onChange={setView}
            items={[
              {
                value: "card",
                label: <OverviewIcon size={16} aria-hidden />,
                ariaLabel: "카드 보기",
              },
              {
                value: "list",
                label: <TaskIcon size={16} aria-hidden />,
                ariaLabel: "목록 보기",
              },
            ]}
          />
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <Tag
                key={tag}
                removeLabel={`${tag} 태그 지우기`}
                onRemove={() => setTags((list) => list.filter((item) => item !== tag))}
              >
                {tag}
              </Tag>
            ))}
          </div>
          <Tabs
            className="w-full"
            label="프로젝트 범위"
            value="all"
            items={[
              { key: "all", label: "전체" },
              { key: "main", label: "메인 프로젝트" },
              { key: "fav", label: "즐겨찾기" },
            ]}
          />
          {/* 데이터가 0개일 때 도구 줄: 모두 비활성 · 기본값만 선택 표시 */}
          <div className="flex w-full flex-wrap items-center gap-2">
            <Segmented
              label="프로젝트 상태 (비활성)"
              value="all"
              onChange={setSeg}
              disabled
              items={[
                { value: "all", label: "전체", count: 0 },
                { value: "plan", label: "계획", count: 0 },
                { value: "active", label: "진행 중", count: 0 },
              ]}
            />
            <Chip disabled icon={<WarningIcon size={16} aria-hidden />} count={0}>
              마감 지남만
            </Chip>
            <div className="w-60 max-w-full">
              <SearchField
                value=""
                onChange={setQuery}
                placeholder="프로젝트 검색"
                ariaLabel="프로젝트 검색 (비활성)"
                disabled
              />
            </div>
          </div>
          <Tabs
            className="w-full"
            label="프로젝트 범위 (비활성)"
            value="all"
            disabled
            items={[
              { key: "all", label: "전체" },
              { key: "main", label: "메인 프로젝트" },
              { key: "fav", label: "즐겨찾기" },
            ]}
          />
        </Section>

        <Section
          id="toolbar"
          title="도구 줄 · [필터 n] · [보기] (1023 이하 아이콘 36) · 모바일 [검색] · 칩 줄 · 필터 2단계 · 보기 (CHANGES-1201 M)"
        >
          <div className="flex items-center gap-2">
            <FilterButton count={0} isOpen={false} onClick={() => setLate((value) => !value)} />
            <FilterButton count={late ? 1 : 0} isOpen={false} onClick={() => undefined} />
            <ViewButton isOpen={false} onClick={() => undefined} />
            <SearchButton label="프로젝트 검색" onClick={() => undefined} />
          </div>
          {/* 모바일(767 이하)에서만 보임: [검색] → 도구 줄 자리 검색 칸 + [취소] (FX-M-05) */}
          <MobileSearchRow
            value={query}
            onChange={setQuery}
            placeholder="프로젝트 검색"
            resultCount={query ? 1 : 0}
            onCancel={() => setQuery("")}
          />
          <div className="w-70 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
            <FilterPanel
              categories={[
                {
                  key: "priority",
                  label: "우선순위",
                  icon: <DeadlineChangedIcon size={16} aria-hidden />,
                  options: [
                    { value: "HIGH", label: "높음", count: 2 },
                    { value: "LOW", label: "낮음", count: 1 },
                  ],
                  selected: late ? ["HIGH"] : [],
                  onChange: (values) => setLate(values.length > 0),
                },
              ]}
            />
          </div>
          <div className="w-75 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
            <ViewPanel onReset={() => setLate(false)} isDefault={!late}>
              <ViewSelectRow
                label="정렬"
                value="due"
                onChange={() => undefined}
                options={[{ value: "due", label: "마감일 빠른 순" }]}
              />
              <ViewSwitchRow label="완료 항목 숨기기" checked={late} onChange={setLate} />
            </ViewPanel>
          </div>
          <Button onClick={() => setIsSheetOpen(true)}>바텀시트 열기</Button>
          {/* 모바일(767 이하)에서만 보임: 오른쪽 아래 떠 있는 [＋ 추가] → 빠른 추가 시트 (CMP-Button ⑤ · 보드 05-m) */}
          <FloatingAddButton
            label="태스크 추가"
            isHidden={isQuickSheetOpen}
            onClick={() => setIsQuickSheetOpen(true)}
          />
          <QuickAddSheet
            isOpen={isQuickSheetOpen}
            onClose={() => setIsQuickSheetOpen(false)}
            target="견본 프로젝트"
            placeholder="태스크 이름"
            onSubmit={() => undefined}
          />
          {/* 필터 창: 웹 · 태블릿 팝오버(바로 적용) · 모바일 시트([결과 n개 보기]를 눌러야 적용) */}
          <Button ref={filterLayerRef} onClick={() => setIsFilterLayerOpen(true)}>
            필터 창 열기
          </Button>
          <FilterLayer
            isOpen={isFilterLayerOpen}
            onClose={() => setIsFilterLayerOpen(false)}
            anchorRef={filterLayerRef}
            countWith={(draft) => ((draft.priority ?? []).length > 0 ? 2 : 3)}
            categories={[
              {
                key: "priority",
                label: "우선순위",
                icon: <DeadlineChangedIcon size={16} aria-hidden />,
                options: [
                  { value: "HIGH", label: "높음", count: 2 },
                  { value: "LOW", label: "낮음", count: 1 },
                ],
                selected: late ? ["HIGH"] : [],
                onChange: (values) => setLate(values.length > 0),
              },
            ]}
          />
          <BottomSheet
            isOpen={isSheetOpen}
            onClose={() => setIsSheetOpen(false)}
            title="보기"
            onReset={() => setLate(false)}
            isResetDisabled={!late}
            submitLabel="결과 9개 보기"
          >
            <ViewPanel onReset={() => setLate(false)} isDefault={!late}>
              <ViewSwitchRow label="완료 항목 숨기기" checked={late} onChange={setLate} />
            </ViewPanel>
          </BottomSheet>
          <AppliedFilters
            items={[
              {
                key: "p",
                label: "프로젝트: 견본",
                name: "프로젝트 견본",
                onRemove: () => undefined,
              },
              ...(late
                ? [
                    {
                      key: "late",
                      label: "마감 지남만",
                      name: "마감 지남만",
                      onRemove: () => setLate(false),
                    },
                  ]
                : []),
            ]}
            onReset={() => setLate(false)}
          />
        </Section>

        <Section
          id="notice"
          title="안내 띠 · 지연 빨강 · 보류 노랑 · 완료 회색 (보드 ST-W-01 · 05 · 07)"
        >
          <NoticeBand
            tone="bad"
            icon={<WarningIcon size={18} />}
            title="마감일이 3일 지났어요."
            action={<Button size="sm">마감일 변경</Button>}
          >
            지연된 프로젝트에는 새 목표 · 태스크 · 메모를 추가할 수 없어요.
          </NoticeBand>
          <NoticeBand
            tone="warn"
            icon={<PauseIcon size={18} />}
            title="보류 중인 프로젝트예요."
            action={<Button size="sm">진행 재개</Button>}
          >
            새 목표 · 태스크 · 메모를 추가할 수 없어요.
          </NoticeBand>
          <Button lockedTip="지연된 프로젝트에는 추가할 수 없어요">추가</Button>
        </Section>

        <Section id="swatch" title="색 칸 · 28 · 한 줄 10개">
          <span id={colorLabelId} className="sr-only">
            색상
          </span>
          <ColorSwatches value={color} onChange={setColor} labelledBy={colorLabelId} />
        </Section>

        <Section id="layer" title="드로어 · 확인창 · 팝오버 · 메뉴 · 토스트">
          <Button variant="primary" onClick={() => setIsDrawerOpen(true)}>
            드로어 열기
          </Button>
          <Button ref={popAnchorRef} onClick={() => setIsPopOpen((open) => !open)}>
            프로젝트 고르기
            <ChevronDownIcon size={16} aria-hidden />
          </Button>
          <MoreMenu label="프로젝트 메뉴" orientation="vertical">
            {(close) => <MenuItem onSelect={close}>상세 보기</MenuItem>}
          </MoreMenu>
          <MoreMenu label="프로젝트 메뉴">
            {(close) => (
              <>
                <MenuItem onSelect={close}>상세 보기</MenuItem>
                <MenuItem onSelect={close}>메인 지정</MenuItem>
                <MenuItem onSelect={close} disabledTip="지연된 프로젝트에는 추가할 수 없어요">
                  태스크 추가 (막힘)
                </MenuItem>
                <MenuSeparator />
                <MenuItem danger onSelect={close}>
                  삭제
                </MenuItem>
              </>
            )}
          </MoreMenu>
          <Button onClick={() => toast(TOAST_TEXT.saved)}>토스트</Button>
          <span className="inline-flex items-center gap-2 text-sm">
            빠른 입력 <Kbd>Enter ↵</Kbd>
          </span>
          <Button onClick={() => toast(TOAST_TEXT.deleted, { undo: () => undefined })}>
            되돌리기 토스트
          </Button>
          <Button onClick={() => toast(TOAST_TEXT.saveFailed, { retry: () => undefined })}>
            오류 토스트
          </Button>
          <Button variant="danger" onClick={() => setIsDeleteOpen(true)}>
            삭제 확인
          </Button>
          <div className="w-90 max-w-full">
            <QuickAddInput
              placeholder={QUICK_ADD_PLACEHOLDER.task}
              ariaLabel="태스크 추가"
              onSubmit={(value) => toast(`${value} · ${TOAST_TEXT.saved}`)}
            />
          </div>
          <Popover
            isOpen={isPopOpen}
            onClose={() => setIsPopOpen(false)}
            anchorRef={popAnchorRef}
            title="프로젝트 선택"
            width={320}
            role="listbox"
          >
            <PickRow
              selected={picked === null}
              onSelect={() => setPicked(null)}
              leading={
                <span className="size-2.5 rounded-full border border-[var(--t3)]" aria-hidden />
              }
            >
              <span className="text-[var(--t2)]">프로젝트 없음</span>
            </PickRow>
            <PickRow
              selected={picked === 1}
              onSelect={() => setPicked(1)}
              leading={<span className="size-2.5 rounded-full bg-[var(--c-project)]" aria-hidden />}
            >
              팀 업무와 목표와 일정과 담당자를 한곳에서 관리하는 전사 협업 워크스페이스 구축
              프로젝트
            </PickRow>
            <PickRow selected={picked === 2} onSelect={() => setPicked(2)} trailing="~ 12.20">
              Board UI 고도화
            </PickRow>
          </Popover>
        </Section>

        <Section id="empty" title="빈 상태 · 점선 · 판 안 흰 카드(결과 없음)">
          <EmptyState
            className="w-full"
            icon={<ProjectIcon size={48} />}
            title="프로젝트가 없어요"
            actions={<Button variant="primary">추가</Button>}
          />
          <div className="w-full rounded-[var(--radius-lg)] bg-[var(--task-panel)] p-4">
            <EmptyState
              variant="card"
              icon={<SearchIcon size={48} />}
              title="조건에 맞는 태스크가 없어요"
              text="우선순위 높음 조건으로 찾았어요."
              actions={<Button size="sm">필터 초기화</Button>}
            />
          </div>
        </Section>

        <MoreSections />

        <Section id="folder" title="폴더 카드 · 모자이크">
          <div className="grid w-full grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            <FolderCard
              color={color}
              isMain
              title="팀 업무와 목표와 일정과 담당자를 한곳에서 관리하는 전사 협업 워크스페이스 구축 프로젝트"
              titleAction={
                <MoreMenu label="프로젝트 메뉴" orientation="vertical">
                  {(close) => <MenuItem onSelect={close}>상세 보기</MenuItem>}
                </MoreMenu>
              }
              meta="~ 2026.09.01 · 목표 1/4 · 태스크 6/9 · 진행률 67%"
              href="#"
            >
              <Mosaic days={SAMPLE_DAYS} color={color} />
            </FolderCard>
            <FolderCard color="teal" title="스토어 출시 준비" meta="~ 2026.08.20 · 진행률 50%">
              <Mosaic days={SAMPLE_DAYS.slice(40)} color="teal" />
            </FolderCard>
          </div>
          {/* 추가 카드: 보통 · 비활성(선택 모드) — 같은 줄 카드 높이를 채운다 */}
          <div className="grid w-full grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            <FolderAddCard title="즐겨찾기 추가" description="1개 더 추가할 수 있어요" />
            <FolderAddCard
              title="즐겨찾기 추가"
              description="선택 중에는 추가할 수 없어요"
              disabled
            />
          </div>
          {/* 10색 메인 라벨 · 메타 글자(--project-*-ink) 대비 확인용 */}
          <div className="grid w-full grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-5">
            {PROJECT_COLOR_KEYS.map((key) => (
              <FolderCard
                key={key}
                color={key}
                isMain
                title={PROJECT_PALETTE[key].label}
                meta="~ 2026.08.20 · 진행률 50%"
              />
            ))}
          </div>
        </Section>
      </div>

      <Drawer
        isOpen={isDrawerOpen}
        onClose={() => setIsConfirmOpen(true)}
        title="프로젝트 추가"
        panelRef={panelRef}
        footer={
          <>
            <Button onClick={() => setIsConfirmOpen(true)}>{BUTTON_LABEL.cancel}</Button>
            <Button variant="primary">{BUTTON_LABEL.create}</Button>
          </>
        }
      >
        <Field label="이름" htmlFor={`${nameId}-d`} required>
          <TextInput id={`${nameId}-d`} placeholder="프로젝트 이름 입력" maxLength={50} />
        </Field>
        <Field label="색상" labelId={`${colorLabelId}-d`}>
          <ColorSwatches value={color} onChange={setColor} labelledBy={`${colorLabelId}-d`} />
        </Field>
        <Button variant="ghost" size="sm" className="-ml-2 self-start" aria-expanded={false}>
          <ChevronDownIcon size={16} aria-hidden />
          추가 설정
          <span className="text-[var(--t3)]">· 기간, 설명, 태그</span>
        </Button>
        <TagField tags={tags} onChange={setTags} />
      </Drawer>
      <DiscardConfirmDialog
        isOpen={isConfirmOpen}
        withinRef={panelRef}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={() => {
          setIsConfirmOpen(false);
          setIsDrawerOpen(false);
        }}
      />
      <DeleteConfirmDialog
        target="프로젝트"
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={() => {
          setIsDeleteOpen(false);
          toast(TOAST_TEXT.deleted, { undo: () => undefined });
        }}
      />
    </main>
  );
}

// 견본에 빠져 있던 13개 (11.26). 앱에서 쓰는 모양 · 상태(기본 · 선택 · 비활성 · 오류) 그대로
function MoreSections() {
  const [checks, setChecks] = useState({ a: false, b: true });
  const [start, setStart] = useState("");
  const [due, setDue] = useState("2026-11-30");
  const [pill, setPill] = useState<"TODO" | "IN_PROGRESS" | "DONE">("TODO");
  const [radio, setRadio] = useState<"light" | "dark">("light");
  const [priority, setPriority] = useState<"HIGH" | "MEDIUM" | "LOW">("MEDIUM");
  const [isOn, setIsOn] = useState(true);
  const [isOff, setIsOff] = useState(false);
  const [picked, setPicked] = useState<string[]>(["기획"]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCoachOpen, setIsCoachOpen] = useState(false);
  const priorities = [
    { value: "HIGH" as const, label: "높음" },
    { value: "MEDIUM" as const, label: "보통" },
    { value: "LOW" as const, label: "낮음" },
  ];

  return (
    <>
      <Section id="badge" title="배지 · 24 · 작게 20 · 점 6">
        <Badge tone="n" dot>
          계획
        </Badge>
        <Badge tone="info" dot>
          진행 중
        </Badge>
        <Badge tone="warn" dot>
          보류
        </Badge>
        <Badge tone="ok" dot>
          완료
        </Badge>
        <Badge tone="bad">3일 지남</Badge>
        <Badge tone="info" dot small>
          진행 중
        </Badge>
      </Section>

      <Section id="card" title="카드 · 기본 · 누를 수 있음 · 고르는 중 · 쓰는 카드(포커스 = 입력)">
        <Card className="w-60 p-4 text-sm">기본</Card>
        <Card interactive className="w-60 p-4 text-sm">
          누를 수 있음 (호버)
        </Card>
        <Card interactive selected className="w-60 p-4 text-sm">
          고르는 중
        </Card>
        <Card elevated interactive className="w-60 p-4 text-sm">
          테두리 없는 카드 · 누를 수 있음 (호버)
        </Card>
        <Card field className="flex h-13 w-80 items-center pr-2 pl-4">
          <QuickAddInput
            variant="plain"
            size="sm"
            placeholder={QUICK_ADD_PLACEHOLDER.task}
            ariaLabel="쓰는 카드 견본"
            onSubmit={() => undefined}
          />
        </Card>
      </Section>

      <Section id="period" title="기간 묶음 · 총 n일 · 시작 전">
        <div className="w-90">
          <PeriodFields
            startValue="2026-11-30"
            endValue="2026-12-20"
            start={<DateField label="시작일" value="2026-11-30" onChange={() => undefined} />}
            end={<DateField label="마감일" value="2026-12-20" onChange={() => undefined} />}
            startHelp="진행 중으로 바꾼 날 (자동)"
          />
        </div>
        <div className="w-90">
          <PeriodFields
            startValue=""
            endValue="2026-12-20"
            start={
              <DateField label="시작일" value="" placeholder="시작 전" onChange={() => undefined} />
            }
            end={<DateField label="마감일" value="2026-12-20" onChange={() => undefined} />}
            startHelp="진행 중이 되면 자동으로"
          />
        </div>
      </Section>

      <Section id="added-label" title="추가한 것 라벨 · 테두리 없는 카드">
        <AddedLabel kind="task" count={2} />
        <AddedLabel kind="goal" count={1} />
        <Card elevated className="w-60 p-4 text-sm">
          테두리 없이 옅은 그림자 (다크는 1px 테두리 그림자)
        </Card>
      </Section>

      <Section id="goal-mosaic" title="목표 모자이크 · 56 / 44 · 40 · 칸 한 줄 14">
        <GoalMosaic counts={{ done: 2, doing: 1, todo: 1 }} tone="doing" />
        <GoalMosaic counts={{ done: 1, doing: 1, todo: 4 }} tone="doing" />
        <GoalMosaic counts={{ done: 5, doing: 3, todo: 4 }} tone="doing" />
        <GoalMosaic counts={{ done: 9, doing: 4, todo: 7 }} tone="doing" />
        <GoalMosaic counts={{ done: 0, doing: 0, todo: 0 }} tone="todo" />
        <GoalMosaic counts={{ done: 3, doing: 0, todo: 0 }} tone="done" size="compact" />
        <GoalMosaic counts={{ done: 2, doing: 1, todo: 1 }} tone="doing" variant="strip" />
        <GoalMosaic counts={{ done: 2, doing: 1, todo: 1 }} tone="doing" size="sm" />
        <GoalMosaic counts={{ done: 3, doing: 0, todo: 0 }} tone="done" size="sm" />
        <GoalMosaic counts={{ done: 0, doing: 0, todo: 4 }} tone="todo" size="sm" />
      </Section>

      <Section id="checkbox" title="체크박스 · 해제 · 선택 · 일부">
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={checks.a} onChange={(a) => setChecks((v) => ({ ...v, a }))} />
          해제
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={checks.b} onChange={(b) => setChecks((v) => ({ ...v, b }))} />
          선택
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={false} indeterminate onChange={() => undefined} />
          일부
        </label>
        <span className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={false}
            onChange={() => undefined}
            label="막힘"
            disabled
            disabledTip="보류 중인 프로젝트에서는 고칠 수 없어요"
          />
          막힘 (보류)
        </span>
        {(["todo", "doing", "done"] as const).map((state) => (
          <span key={state} className="flex items-center gap-2 text-sm">
            <Checkbox state={state} checked={state === "done"} onChange={() => undefined} />
            상태 {state === "todo" ? "할 일" : state === "doing" ? "진행 중" : "완료"}
          </span>
        ))}
        {(["todo", "doing", "done"] as const).map((state) => (
          <span key={`sm-${state}`} className="flex items-center gap-2 text-sm">
            <Checkbox
              state={state}
              size="sm"
              readOnly
              checked={state === "done"}
              onChange={() => undefined}
            />
            14 보기만 (일정 줄)
          </span>
        ))}
      </Section>

      <Section id="pickchip" title="고르기 칩 · 28 · 값 칩(× 지움) · 압정 (CHANGES-1201 L-2 · L-3)">
        <PickChip
          label="우선순위"
          icon={<DeadlineChangedIcon size={14} aria-hidden />}
          onClick={() => undefined}
        />
        <PickChip
          label="우선순위"
          icon={<DeadlineChangedIcon size={14} aria-hidden />}
          valueLabel="높음"
          onClick={() => undefined}
          onClear={() => undefined}
        />
        <DateField variant="chip" label="마감일" value={due} onChange={setDue} />
        <span className="relative inline-flex h-10 w-20 rounded-[var(--radius-md)] bg-[var(--surface)] shadow-[var(--shadow-soft)]">
          <Pin className="absolute top-2 left-1/2 -translate-x-1/2" />
        </span>
      </Section>

      <Section id="radio" title="라디오 점 · 해제 · 선택">
        {(["light", "dark"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={radio === mode}
            onClick={() => setRadio(mode)}
            className="kit-focus flex cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] text-sm"
          >
            <RadioDot checked={radio === mode} />
            {mode === "light" ? "라이트" : "다크"}
          </button>
        ))}
      </Section>

      <Section id="switch" title="스위치 · 켬 · 끔">
        <Switch label="켬" checked={isOn} onChange={setIsOn} />
        <Switch label="끔" checked={isOff} onChange={setIsOff} />
      </Section>

      <Section id="datefield" title="날짜 · 비어 있음 · 값 · 속성 줄 · 비활성 · 오류 · 연동">
        <div className="w-50">
          <DateField label="시작일" value={start} onChange={setStart} />
        </div>
        <div className="w-50">
          <DateField label="마감일" value={due} onChange={setDue} />
        </div>
        <div className="w-60">
          <DateField variant="row" label="마감일" value={due} onChange={setDue} />
        </div>
        <div className="w-50">
          <DateField label="지금 마감일" value="2026-09-01" onChange={() => undefined} disabled />
        </div>
        <div className="w-50">
          <DateField label="마감일" value="" onChange={() => undefined} invalid />
        </div>
        <div className="w-50">
          <DateField label="마감일" value="2026-12-31" onChange={() => undefined} linked />
        </div>
      </Section>

      <Section id="select" title="선택 칸 · 입력칸 · 작게 28 × 148 · 글자형">
        <div className="w-50">
          <Select label="우선순위" value={priority} onChange={setPriority} options={priorities} />
        </div>
        <Select
          size="sm"
          label="우선순위"
          value={priority}
          onChange={setPriority}
          options={priorities}
        />
        <Select
          variant="text"
          label="우선순위"
          value={priority}
          onChange={setPriority}
          options={priorities}
        />
      </Section>

      <Section id="pillgroup" title="알약 묶음 · 점 · 숫자 · 선택 · 비활성">
        <PillGroup
          label="태스크 상태"
          value={pill}
          onChange={setPill}
          items={[
            { value: "TODO", label: "할 일", dotClassName: badgeDotClassName.n, count: 3 },
            {
              value: "IN_PROGRESS",
              label: "진행 중",
              dotClassName: badgeDotClassName.info,
              count: 2,
            },
            { value: "DONE", label: "완료", dotClassName: badgeDotClassName.ok, count: 4 },
          ]}
        />
        <PillGroup
          label="태스크 상태 (비활성)"
          value="IN_PROGRESS"
          onChange={setPill}
          disabled
          items={[
            { value: "TODO", label: "할 일", dotClassName: badgeDotClassName.n, count: 0 },
            {
              value: "IN_PROGRESS",
              label: "진행 중",
              dotClassName: badgeDotClassName.info,
              count: 0,
            },
            { value: "DONE", label: "완료", dotClassName: badgeDotClassName.ok, count: 0 },
          ]}
        />
      </Section>

      <Section id="tagpicker" title="태그 고르기 · 최대 2개 (다 고르면 나머지 비활성)">
        <div className="w-80">
          <TagPicker
            label="태그"
            options={["기획", "개발", "디자인"]}
            value={picked}
            onChange={setPicked}
            max={2}
          />
        </div>
      </Section>

      <Section id="marker" title="프로젝트 표시 · 색 점 · 메인 왕관">
        <span className="flex items-center gap-2 text-sm">
          <ProjectMarker color="teal" />
          스토어 출시 준비
        </span>
        <span className="flex items-center gap-2 text-sm">
          <ProjectMarker color="indigo" isMain />
          메인 프로젝트
        </span>
      </Section>

      <Section id="modal" title="모달 · 폼 480">
        <Button onClick={() => setIsModalOpen(true)}>모달 열기</Button>
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title="즐겨찾기 추가"
          footer={
            <>
              <Button onClick={() => setIsModalOpen(false)}>{BUTTON_LABEL.cancel}</Button>
              <Button variant="primary" onClick={() => setIsModalOpen(false)}>
                {BUTTON_LABEL.save}
              </Button>
            </>
          }
        >
          <p className="text-sm text-[var(--t2)]">즐겨찾기는 최대 3개까지 추가할 수 있어요.</p>
        </Modal>
      </Section>

      <Section id="coachmark" title="코치마크 · 어두운 말풍선 300 · n / 4">
        <span
          data-gallery-coach
          className="rounded-[var(--radius-sm)] border border-[var(--border)] px-3 py-2 text-sm"
        >
          비출 곳
        </span>
        <Button onClick={() => setIsCoachOpen(true)}>코치마크 열기</Button>
        {isCoachOpen ? (
          <Coachmark
            target="[data-gallery-coach]"
            step={1}
            total={4}
            title="프로젝트는 폴더 카드예요"
            text="색 · 상태 · 기간과 활동 모자이크가 한 장에 보여요. 조각이 클수록 그날 많이 했다는 뜻이에요."
            onNext={() => setIsCoachOpen(false)}
            onSkip={() => setIsCoachOpen(false)}
          />
        ) : null}
      </Section>

      <Section id="tourbanner" title="안내 띠 · 44 · 768 이상 / 767 이하 짧은 글">
        <div className="w-full">
          <TourBanner
            text="예시 데이터로 둘러보는 중이에요"
            detail="바꿔도 내 기록에는 남지 않아요"
            shortText="예시 둘러보는 중"
            secondaryLabel="둘러보기 끝내기"
            onSecondary={() => undefined}
            primaryLabel="내 기록 시작하기"
            onPrimary={() => undefined}
          />
        </div>
      </Section>
    </>
  );
}
