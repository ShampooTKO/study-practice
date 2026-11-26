import { latestWrongIds, SEGMENT_SIZE, shuffle, shuffleWithinCategories } from "@/lib/quiz-logic";
import { listQuestionMeta } from "@/lib/repo";
import { getStore } from "@/lib/store";
import { categoryName, isPracticable } from "@/lib/types";
import type { AnswerRecord, Session } from "@/lib/types";

export async function listWrongQuestions(workbookId?: string) {
  const [questions, records] = await Promise.all([
    listQuestionMeta(workbookId),
    getStore().select<AnswerRecord>(
      "answer_records",
      {},
      "id, question_id, is_correct, answered_at"
    ),
  ]);
  const wrong = latestWrongIds(records);
  return questions.filter((q) => wrong.has(q.id) && isPracticable(q));
}

export type SessionRequest =
  | { mode: "category"; workbookId: string; category: string | null }
  | { mode: "whole"; workbookId: string; order: "shuffle" | "original" }
  | { mode: "wrong"; workbookId: string | null };

async function pickQuestionIds(request: SessionRequest): Promise<string[]> {
  if (request.mode === "wrong") {
    const wrong = await listWrongQuestions(request.workbookId ?? undefined);
    return shuffle(wrong).slice(0, SEGMENT_SIZE).map((q) => q.id);
  }
  const all = (await listQuestionMeta(request.workbookId)).filter(isPracticable);
  if (request.mode === "category") {
    const pool =
      request.category === null
        ? all
        : all.filter((q) => categoryName(q.category) === request.category);
    return shuffle(pool).slice(0, SEGMENT_SIZE).map((q) => q.id);
  }
  return (request.order === "original" ? all : shuffleWithinCategories(all)).map((q) => q.id);
}

/** 出題セットを作成してIDを返す。対象が無ければnull */
export async function createSession(request: SessionRequest): Promise<string | null> {
  const ids = await pickQuestionIds(request);
  if (ids.length === 0) return null;
  const [session] = await getStore().insert<Session>("sessions", [
    {
      mode: request.mode,
      workbook_id: request.workbookId,
      question_ids: ids,
      total_count: ids.length,
    },
  ]);
  return session.id;
}
