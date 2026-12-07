/**
 * 화면 고정 글 (버튼 · 확인창 · 토스트 · 빠른 입력). 원문: REBUILD.md 5-3 (2026-11-24 확정).
 * 화면 · 컴포넌트에 같은 글을 직접 쓰지 않고 여기서 가져온다.
 */

/** 버튼 이름 */
export const BUTTON_LABEL = {
  /** 만들기 드로어의 주 버튼 */
  create: "만들기",
  /** 수정 · 상세 드로어의 주 버튼 (바꾼 것이 없으면 비활성) */
  save: "저장",
  cancel: "취소",
  delete: "삭제",
  close: "닫기",
  /** 헤더의 만들기 드로어 여는 버튼 (「+ 추가」) */
  add: "추가",
  undo: "되돌리기",
  retry: "다시 시도",
  /** 복제 토스트 (보드 03-h) */
  open: "열기",
  /** 마감일 변경 토스트 → 디테일 기록 탭 (Guide ⑤ 토스트 문구 모음) */
  history: "기록 보기",
  /** 바꾼 채로 닫을 때 확인창의 남기 버튼 (CHANGES-1201 B 메모 상세) */
  keepEditing: "이어서 하기",
} as const;

/** 바꾼 채로 닫을 때 확인창 */
export const DISCARD_CONFIRM = {
  title: "저장하지 않고 닫을까요?",
  text: "수정한 내용이 사라져요.",
} as const;

/** 삭제 확인 설명 */
export const DELETE_CONFIRM_TEXT = "삭제하면 되돌릴 수 없어요.";

/**
 * 프로젝트 삭제 확인창 앞 문장 (보드 03-f). 0개인 것은 빼고, 모두 0이면 빈 문자열.
 *
 * @example
 * projectDeleteDetail({ goals: 4, tasks: 9, memos: 3 }) // "목표 4개, 태스크 9개, 메모 3개도 함께 삭제돼요."
 */
export function projectDeleteDetail(counts: { goals: number; tasks: number; memos: number }) {
  const parts = [
    counts.goals ? `목표 ${counts.goals}개` : "",
    counts.tasks ? `태스크 ${counts.tasks}개` : "",
    counts.memos ? `메모 ${counts.memos}개` : "",
  ].filter(Boolean);
  return parts.length ? `${parts.join(", ")}도 함께 삭제돼요.` : "";
}

/**
 * 삭제 확인 제목. 받침에 따라 「을 · 를」을 붙인다.
 *
 * @param target - 지울 대상 이름. 예: "프로젝트", "‘스토어 출시 준비’"
 *
 * @example
 * deleteConfirmTitle("프로젝트") // "프로젝트를 삭제할까요?"
 */
export function deleteConfirmTitle(target: string) {
  return `${target}${objectParticle(target)} 삭제할까요?`;
}

/** 토스트 글 */
export const TOAST_TEXT = {
  saved: "저장했어요",
  deleted: "삭제했어요",
  undone: "되돌렸어요",
  saveFailed: "저장하지 못했어요",
  /** 이 브라우저에 저장 실패 (용량 초과 · 사생활 모드) — 한 번만 */
  storageFailed: "이 브라우저에 저장하지 못했어요",
  /** 설정 → 데이터 「모두 지우기」 (프로토타입 wipe) */
  allCleared: "모든 데이터를 삭제했어요",
  archived: "보관했어요",
  restored: "되돌렸어요",
  mainCleared: "메인 프로젝트를 해제했어요",
  favoriteAdded: "즐겨찾기에 추가했어요",
  favoriteRemoved: "즐겨찾기에서 뺐어요",
  favoriteFull: "즐겨찾기는 최대 3개까지 추가할 수 있어요",
  /** 마감일 변경 드로어 저장 + [기록 보기] (Guide ⑤ 토스트 문구 모음) */
  deadlineChanged: "마감일을 변경했어요",
  /** 프로젝트 삭제 — 버튼 없음 (확인창이 「되돌릴 수 없어요」) */
  projectDeleted: "프로젝트를 삭제했어요",
  /** 목표 ⋯ 「완료」 (프로토타입 gmenu) */
  goalCompleted: "목표를 완료했어요",
  /** 태스크 체크 (프로토타입 tcheck) */
  taskCompleted: "태스크를 완료했어요",
  /** 메모 ⋯ (프로토타입 mmenu) */
  /** 메모 ⋯ · 상세의 「태스크 추가」 (CHANGES-1201 A) */
  memoToTask: "태스크에 추가했어요",
  /** 메모 ⋯ · 상세의 「목표 추가」 (CHANGES-1201 A) */
  memoToGoal: "목표에 추가했어요",
} as const;

/**
 * 이름이 들어간 토스트 글. 토스트는 이름만 말줄임하고 뒤 글(따옴표 · 조사 · 동사)은 늘 보인다
 * (Guide ⑤ 토스트 규칙 · MSG-1207i).
 */
export type NamedToastText = {
  /** 따옴표 안 이름 (길면 이것만 말줄임) */
  name: string;
  /** 닫는 따옴표부터 끝까지. 예: 「’을 만들었어요」 */
  rest: string;
};

// ‘이름’ + 받침에 맞는 을 / 를 + 동사
function namedToast(name: string, tail: string): NamedToastText {
  return { name, rest: `’${objectParticle(name)} ${tail}` };
}

/**
 * 메인 지정 토스트 — 카드 ⋮ · 디테일 ⋯에서만 (Guide ⑤ 토스트 문구 모음 · MP-W-50 「6-16 02」).
 *
 * @example
 * mainSetToast("포트폴리오") // ‘포트폴리오’를 메인으로 지정했어요
 */
export function mainSetToast(name: string) {
  return namedToast(name, "메인으로 지정했어요");
}

/**
 * 만들기 · 복제 토스트 「‘이름’을 만들었어요」 (+ [열기]는 부르는 쪽).
 *
 * @example
 * createdToast("Portfolio Website") // ‘Portfolio Website’를 만들었어요
 */
export function createdToast(name: string) {
  return namedToast(name, "만들었어요");
}

/** 복제 토스트 — 만들기와 같은 글 (프로토타입 pmenu) */
export const duplicatedToast = createdToast;

/** 빠른 입력 줄 안내 글. 앞의 「+」는 칸 안 아이콘으로 그린다 (프로토타입 data-quick) */
export const QUICK_ADD_PLACEHOLDER = {
  task: "태스크 이름 입력 후 Enter",
  memo: "메모 입력",
} as const;

/** 목표 태그 고르기 (프로토타입 goalTagField) */
export const GOAL_TAG_TEXT = {
  noProject: "프로젝트를 선택하면 태그를 지정할 수 있어요.",
  noTags: "등록된 태그가 없어요. 프로젝트 수정에서 추가할 수 있어요.",
} as const;

/** 프로젝트 태그 칸 (보드 01-a2) */
export const TAG_FIELD_TEXT = {
  label: "태그",
  hint: "목표에서 이 태그를 선택할 수 있어요.",
  add: "+ 태그 추가",
} as const;

/** 메모 카드 바로 저장 표시 */
export const INLINE_SAVE_TEXT = {
  saved: "저장됨",
  failed: "저장하지 못했어요",
} as const;

// 마지막 글자에 받침이 있으면 「을」, 없으면 「를」. 한글이 아니면(따옴표 등) 앞 글자를 본다.
function objectParticle(word: string) {
  const chars = [...word].reverse();
  const last = chars.find((char) => /[가-힣]/.test(char));

  if (!last) {
    return "를";
  }

  return (last.charCodeAt(0) - 0xac00) % 28 === 0 ? "를" : "을";
}

/** 없는 주소일 때 헤더 위치 · 제목 (「프로젝트 / 찾을 수 없음」 · 「목표 / 찾을 수 없음」) */
export const NOT_FOUND_TITLE = "찾을 수 없음";
