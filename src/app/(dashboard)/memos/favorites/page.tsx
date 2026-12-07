import { redirect } from "next/navigation";

// 메모 페이지 탭(메인 프로젝트 · 즐겨찾기)을 없앴다 — 옛 주소는 메모 페이지로 (CHANGES-1201 B)
export default function MemosScopePage() {
  redirect("/memos");
}
