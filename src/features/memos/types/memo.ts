export type MemoZone = "quick" | "archive";

export type MemoRegistrationKind = "goal" | "task";

export type MemoRegistration = {
  kind: MemoRegistrationKind;
  targetId: number;
  projectId: number | null;
};

export type Memo = {
  id: number;
  title: string;
  body: string;
  projectId: number | null;
  createdAt: string;
  /** 마지막으로 고친 시각 (CHANGES-1201 B). 없으면 고친 적 없음 → 카드에 「작성」 */
  updatedAt?: string;
  /** 이 메모로 추가한 태스크 id (CHANGES-1201 A · 여러 번 가능). 예전 데이터는 없을 수 있다 */
  addedTaskIds?: number[];
  /** 이 메모로 추가한 목표 id (CHANGES-1201 A) */
  addedGoalIds?: number[];
  zone: MemoZone;
  sortRank: number;
  registration: MemoRegistration | null;
};
