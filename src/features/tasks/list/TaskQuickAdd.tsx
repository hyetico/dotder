"use client";

import { useEffect, useRef, useState } from "react";

import Button from "@/components/ui/Button";
import { PickChip } from "@/components/ui/Chip";
import DateField from "@/components/ui/DateField";
import { DeadlineChangedIcon, PlusIcon, ProjectIcon } from "@/components/ui/icon";
import { PickRow } from "@/components/ui/Menu";
import Popover from "@/components/ui/Popover";

import { getProjectAddLockTip } from "@/features/projects/utils/projectUtils";
import { TASK_PRIORITY_LABEL, TASK_PRIORITY_ORDER } from "@/features/tasks/taskModel";

import { cn } from "@/lib/cn";
import { projectColorVar } from "@/lib/projectPalette";

import type { Project } from "@/features/projects/types/project";
import type { TaskPriority } from "@/features/tasks/types/task";

export type QuickTaskInput = {
  title: string;
  /** 고른 프로젝트. 없으면 null (프로젝트 없는 태스크) */
  projectId: number | null;
  /** `YYYY-MM-DD` · 고르지 않으면 빈 값 */
  dueDate: string;
  /** 고르지 않으면 null (부르는 쪽 기본값) */
  priority: TaskPriority | null;
};

type TaskQuickAddProps = {
  /** 프로젝트 고르기 목록 (전체 태스크). `fixedProject`가 있으면 프로젝트 칸이 없다 */
  projects?: Project[];
  /** 프로젝트 상세 태스크 탭(05): 이 프로젝트에 넣는다 */
  fixedProject?: Project;
  /** 막힌 까닭. 넘기면 카드 전체가 흐려지고 툴팁 (프로젝트 안에서 지연 · 보류 · 완료) */
  lockedTip?: string;
  onAdd: (input: QuickTaskInput) => Promise<unknown>;
};

const dotOf = (project: Project) => (
  <span
    aria-hidden
    className="size-2 shrink-0 rounded-full"
    style={{ background: projectColorVar(project.color) }}
  />
);

/**
 * 태스크 빠른 추가 — 펼치는 카드 (보드 QA-W-01 ① · CHANGES-1201 K-6 · L-2). 필터 · 보기 줄 위.
 *
 * 기본: 흰 카드 52 · 모서리 12 · 그림자(다크는 1px 선) · ＋ 16 + 「태스크 추가」(--t3).
 * 누르면 그 자리에서 펼침: 테두리 --primary + 링 3px · 1줄 이름 입력 · 2줄(이름 시작선) [프로젝트] [마감일] [우선순위] 28
 * + 오른쪽 [취소] [추가](이름이 비면 흐림). 값을 고르면 값 칩(× 로 지움).
 * Enter · [추가] → 이름만 비우고 펼친 채(고른 값은 남김). [취소] · Esc · 바깥 누르기 → 비우고 접힘. 키 표시는 없다.
 */
export default function TaskQuickAdd({
  projects = [],
  fixedProject,
  lockedTip,
  onAdd,
}: TaskQuickAddProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const projectRef = useRef<HTMLButtonElement>(null);
  const priorityRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState<number | null>(null);
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState<TaskPriority | null>(null);
  const [panel, setPanel] = useState<"project" | "priority" | null>(null);
  const project = projects.find((item) => item.id === projectId);

  const close = () => {
    setIsOpen(false);
    setTitle("");
    setProjectId(null);
    setDueDate("");
    setPriority(null);
    setPanel(null);
  };

  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  // 바깥(카드 · 떠 있는 고르기 층 밖)을 누르면 비우고 접는다
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target || rootRef.current?.contains(target) || target.closest("[data-layer]")) {
        return;
      }
      closeRef.current();
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen]);

  const submit = () => {
    const name = title.trim();
    if (!name) {
      return;
    }
    void onAdd({ title: name, projectId: fixedProject?.id ?? projectId, dueDate, priority });
    setTitle("");
    inputRef.current?.focus();
  };

  if (!isOpen) {
    return (
      <div
        data-tour="quick-add"
        data-tip={lockedTip}
        className={cn(
          "rounded-[var(--radius-md)] bg-[var(--surface)] shadow-[var(--shadow-soft)]",
          lockedTip && "opacity-40",
        )}
      >
        <button
          type="button"
          aria-disabled={lockedTip ? true : undefined}
          onClick={lockedTip ? undefined : () => setIsOpen(true)}
          className={cn(
            "kit-focus flex h-13 w-full items-center gap-2 rounded-[inherit] px-4 text-left text-sm text-[var(--t3)]",
            lockedTip ? "cursor-not-allowed" : "cursor-text",
          )}
        >
          <PlusIcon size={16} aria-hidden />
          태스크 추가
        </button>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      data-tour="quick-add"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          close();
        }
      }}
      className="flex flex-col gap-2 rounded-[var(--radius-md)] border border-[var(--primary)] bg-[var(--surface)] px-4 py-3 shadow-[0_0_0_3px_var(--input-ring)]"
    >
      <div className="flex h-6 items-center gap-2">
        <PlusIcon size={16} aria-hidden className="shrink-0 text-[var(--t3)]" />
        <input
          ref={inputRef}
          autoFocus
          value={title}
          maxLength={100}
          aria-label="태스크 이름"
          placeholder="태스크 이름"
          onChange={(event) => setTitle(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
          }}
          className="kit-input min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--t3)]"
        />
      </div>
      {/* 2줄은 이름 칸 시작선에 맞춘다 (＋ 16 + 사이 8) */}
      <div className="flex flex-wrap items-center gap-1.5 pl-6">
        {fixedProject ? null : (
          <PickChip
            ref={projectRef}
            label="프로젝트"
            icon={<ProjectIcon size={14} aria-hidden />}
            valueLabel={project?.name}
            valueLeading={project ? dotOf(project) : undefined}
            isOpen={panel === "project"}
            onClick={() => setPanel(panel === "project" ? null : "project")}
            onClear={() => setProjectId(null)}
          />
        )}
        <DateField variant="chip" label="마감일" value={dueDate} onChange={setDueDate} />
        <PickChip
          ref={priorityRef}
          label="우선순위"
          icon={<DeadlineChangedIcon size={14} aria-hidden />}
          valueLabel={priority ? TASK_PRIORITY_LABEL[priority] : undefined}
          isOpen={panel === "priority"}
          onClick={() => setPanel(panel === "priority" ? null : "priority")}
          onClear={() => setPriority(null)}
        />
        <span className="flex-1" />
        <Button variant="ghost" size="sm" onClick={close}>
          취소
        </Button>
        <Button variant="primary" size="sm" disabled={!title.trim()} onClick={submit}>
          추가
        </Button>
      </div>

      <Popover
        isOpen={panel === "project"}
        onClose={() => setPanel(null)}
        anchorRef={projectRef}
        title="프로젝트"
        width={300}
        role="listbox"
      >
        <div className="flex max-h-80 flex-col overflow-y-auto [&>*]:shrink-0">
          {projects.map((item) => (
            <PickRow
              key={item.id}
              selected={item.id === projectId}
              // 지연 · 보류 · 완료 프로젝트는 흐리게 + 까닭 툴팁 (B장)
              disabledTip={getProjectAddLockTip(item)}
              leading={dotOf(item)}
              onSelect={() => {
                setProjectId(item.id);
                setPanel(null);
              }}
            >
              {item.name}
            </PickRow>
          ))}
        </div>
      </Popover>
      <Popover
        isOpen={panel === "priority"}
        onClose={() => setPanel(null)}
        anchorRef={priorityRef}
        title="우선순위"
        width={200}
        role="listbox"
      >
        {TASK_PRIORITY_ORDER.map((item) => (
          <PickRow
            key={item}
            selected={item === priority}
            onSelect={() => {
              setPriority(item);
              setPanel(null);
            }}
          >
            {TASK_PRIORITY_LABEL[item]}
          </PickRow>
        ))}
      </Popover>
    </div>
  );
}
