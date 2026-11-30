import { mockGoals } from "@/lib/mock/goals";
import { mockProjects } from "@/lib/mock/projects";
import { mockTasks } from "@/lib/mock/tasks";
import { replaceItems } from "@/lib/storage/dotderData";

/**
 * 마감일을 연동한 목표 · 태스크의 마감을 지금 기준 마감에 맞춘다 (CHANGES-1130 L).
 *
 * 목표 → 프로젝트 마감, 태스크 → 목표 마감(목표가 있을 때) 또는 프로젝트 마감. 기준 마감이 비어 있으면 그대로 둔다.
 * 프로젝트 · 목표 마감을 바꾸는 api가 저장 전에 부른다. 저장은 부른 쪽이 한다.
 */
export function syncLinkedDueDates() {
  const projectEnd = (projectId: number | null) =>
    mockProjects.find((project) => project.id === projectId)?.endDate || "";

  replaceItems(
    mockGoals,
    mockGoals.map((goal) => {
      const end = goal.isDueLinked ? projectEnd(goal.projectId) : "";
      return end && end !== goal.endDate ? { ...goal, endDate: end } : goal;
    }),
  );

  replaceItems(
    mockTasks,
    mockTasks.map((task) => {
      if (!task.isDueLinked) {
        return task;
      }
      const end = task.goalId
        ? mockGoals.find((goal) => goal.id === task.goalId)?.endDate || ""
        : projectEnd(task.projectId);
      return end && end !== task.dueDate ? { ...task, dueDate: end } : task;
    }),
  );
}
