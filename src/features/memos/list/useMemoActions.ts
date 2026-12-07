"use client";

import { useRouter } from "next/navigation";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useToast } from "@/components/ui/Toast";

import { TOAST_TEXT } from "@/content/ui";
import { useGoalMutations } from "@/features/goals/hooks/useGoalMutations";
import { deleteMemo, recordMemoAdded, restoreMemo } from "@/features/memos/api/memos";
import { getProjects } from "@/features/projects/api/projects";
import { getProjectAddLockTip } from "@/features/projects/utils/projectUtils";
import { useTaskMutations } from "@/features/tasks/hooks/useTaskMutations";

import { goalQueryKeys, projectQueryKeys, taskQueryKeys } from "@/lib/queryKeys";

import type { Memo } from "@/features/memos/types/memo";

// 새 태스크 id (목업 저장: 만든 시각을 id로)
const createTaskId = () => Date.now();

/** 메모 제목 = 첫 줄 (CHANGES-1201 A · E-2) */
export const memoHeading = (memo: Pick<Memo, "title">) => memo.title.split("\n")[0];

/**
 * 메모 ⋯ · 메모 상세의 「태스크 추가」 · 「목표 추가」 · 「삭제」 (CHANGES-1201 A).
 *
 * 누르면 드로어 없이 바로 추가한다(제목 = 메모 첫 줄, 설명 = 메모 내용). 몇 번이든 되고 메모는 남는다.
 * 프로젝트 메모 → 그 프로젝트에, 프로젝트 없는 메모 → 프로젝트 없는 태스크 · 목표로 (CHANGES-1201 K-3).
 * 토스트 「태스크에 추가했어요 [보기]」 → 그 상세. 추가가 막힌 프로젝트(지연 · 보류 · 완료)는 `canAdd` false + `addLockTip`.
 *
 * @param onChanged - 메모 목록을 다시 읽는다
 */
export function useMemoActions(memo: Memo, onChanged: () => Promise<unknown>) {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: projects = [] } = useQuery({
    queryKey: projectQueryKeys.all,
    queryFn: getProjects,
  });
  const project = projects.find((item) => item.id === memo.projectId) ?? null;
  const { createTaskMutation } = useTaskMutations(project?.id ?? "all");
  const { addGoalAsync } = useGoalMutations();
  const addLockTip = getProjectAddLockTip(project);
  const canAdd = !addLockTip;

  const failed = (error: unknown) =>
    toast(error instanceof Error && error.message ? error.message : TOAST_TEXT.saveFailed, {
      kind: "bad",
    });

  const addTask = async () => {
    if (addLockTip) {
      return;
    }
    try {
      const id = createTaskId();
      await createTaskMutation.mutateAsync({
        id,
        // 프로젝트 없는 태스크는 0 (tasks API 약속)
        projectId: project?.id ?? 0,
        title: memoHeading(memo),
        description: memo.title,
        status: "TODO",
        priority: "MEDIUM",
        dueDate: "",
        createdBy: 0,
        order: 0,
        fromMemoId: memo.id,
      });
      await recordMemoAdded(memo.id, "task", id);
      await Promise.all([
        onChanged(),
        queryClient.invalidateQueries({ queryKey: taskQueryKeys.all }),
      ]);
      toast(TOAST_TEXT.memoToTask, { view: () => router.push(`/tasks?task=${id}`) });
    } catch (error) {
      failed(error);
    }
  };

  const addGoal = async () => {
    if (addLockTip) {
      return;
    }
    try {
      const goal = await addGoalAsync({
        projectId: project?.id ?? null,
        teamId: project?.teamId ?? null,
        title: memoHeading(memo),
        description: memo.title,
        status: "NOT_STARTED",
        color: project?.color ?? null,
        icon: "layout",
        tags: [],
        startDate: "",
        endDate: "",
        fromMemoId: memo.id,
      });
      await recordMemoAdded(memo.id, "goal", goal.id);
      await Promise.all([
        onChanged(),
        queryClient.invalidateQueries({ queryKey: goalQueryKeys.all }),
      ]);
      toast(TOAST_TEXT.memoToGoal, { view: () => router.push(`/goals?goal=${goal.id}`) });
    } catch (error) {
      failed(error);
    }
  };

  /** 확인창에서 [삭제]를 누른 뒤 부른다. 추가한 태스크 · 목표는 남는다 */
  const remove = async () => {
    await deleteMemo(memo.id);
    await onChanged();
    toast(TOAST_TEXT.deleted, { undo: () => void restoreMemo(memo).then(onChanged) });
  };

  return { project, addLockTip, canAdd, addTask, addGoal, remove };
}
