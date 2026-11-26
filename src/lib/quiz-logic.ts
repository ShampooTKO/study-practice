import type { AnswerRecord } from "@/lib/types";

export const SEGMENT_SIZE = 5;

export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** 分類の並びは原本順を保ち、分類内だけをシャッフルする */
export function shuffleWithinCategories<T extends { category: string }>(items: T[]): T[] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    groups.set(item.category, [...(groups.get(item.category) ?? []), item]);
  }
  return [...groups.values()].flatMap(shuffle);
}

/** 直近の回答が誤答のままの設問ID */
export function latestWrongIds(
  records: Pick<AnswerRecord, "question_id" | "is_correct" | "answered_at">[]
): Set<string> {
  const latest = new Map<string, boolean>();
  const ordered = [...records].sort(
    (a, b) => Date.parse(a.answered_at) - Date.parse(b.answered_at)
  );
  for (const r of ordered) latest.set(r.question_id, r.is_correct);
  return new Set([...latest].filter(([, correct]) => !correct).map(([id]) => id));
}
