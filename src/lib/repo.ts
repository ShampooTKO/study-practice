import { getStore } from "@/lib/store";
import { isPracticable } from "@/lib/types";
import type { AnswerRecord, Question, QuestionInput, Session, Workbook } from "@/lib/types";

export type QuestionMeta = Pick<
  Question,
  "id" | "workbook_id" | "position" | "category" | "choices" | "correct_choice"
>;

const META = "id, workbook_id, position, category, choices, correct_choice";

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

export async function listWorkbooks() {
  const store = getStore();
  const [workbooks, questions] = await Promise.all([
    store.select<Workbook>("workbooks"),
    store.select<QuestionMeta>("questions", {}, META),
  ]);
  return workbooks
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((w) => {
      const own = questions.filter((q) => q.workbook_id === w.id);
      return { ...w, total: own.length, practicable: own.filter(isPracticable).length };
    });
}

export async function getWorkbook(id: string) {
  const [workbook] = await getStore().select<Workbook>("workbooks", { id });
  return workbook ?? null;
}

export async function listQuestionMeta(workbookId?: string) {
  const where: Record<string, string> = workbookId ? { workbook_id: workbookId } : {};
  return (await getStore().select<QuestionMeta>("questions", where, META)).sort(byPosition);
}

export async function listQuestions(workbookId: string) {
  const rows = await getStore().select<Question>("questions", { workbook_id: workbookId });
  return rows.sort(byPosition);
}

/** 指定した順序のまま問題を返す(削除済みのIDは除く) */
export async function getQuestions(ids: string[]) {
  if (ids.length === 0) return [];
  const rows = await getStore().select<Question>("questions", { id: ids });
  const byId = new Map(rows.map((q) => [q.id, q]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

export async function createWorkbook(title: string, sourceFile: string, questions: QuestionInput[]) {
  const store = getStore();
  const [workbook] = await store.insert<Workbook>("workbooks", [{ title, source_file: sourceFile }]);
  try {
    await store.insert(
      "questions",
      questions.map((q, i) => ({ ...q, workbook_id: workbook.id, position: i + 1 }))
    );
  } catch (e) {
    await store.remove("workbooks", { id: workbook.id });
    throw e;
  }
  return workbook.id;
}

const imageNames = (q: QuestionInput) =>
  [q.body, q.explanation, ...q.choices].flatMap((content) =>
    content.flatMap((s) => (s.type === "image" ? [s.src] : []))
  );

/** どの問題からも参照されなくなった画像を消す(共有資料の画像は複数の問題が参照する) */
async function removeUnusedImages(workbookId: string, candidates: string[]) {
  if (candidates.length === 0) return;
  const used = new Set((await listQuestions(workbookId)).flatMap(imageNames));
  await getStore().removeImages([...new Set(candidates)].filter((name) => !used.has(name)));
}

export async function updateQuestion(id: string, input: QuestionInput) {
  const [before] = await getQuestions([id]);
  if (!before) return;
  await getStore().update("questions", { id }, input);
  await removeUnusedImages(before.workbook_id, imageNames(before));
}

export async function deleteQuestion(id: string) {
  const [question] = await getQuestions([id]);
  if (!question) return;
  await getStore().remove("questions", { id });
  await removeUnusedImages(question.workbook_id, imageNames(question));
}

export async function deleteWorkbook(id: string) {
  const store = getStore();
  const questions = await listQuestions(id);
  await store.remove("workbooks", { id });
  await store.removeImages(questions.flatMap(imageNames));
}

export async function renameWorkbook(id: string, title: string) {
  await getStore().update("workbooks", { id }, { title });
}

export async function getSession(id: string) {
  const [session] = await getStore().select<Session>("sessions", { id });
  return session ?? null;
}

export async function getAnswerRecords(sessionId: string) {
  return getStore().select<AnswerRecord>("answer_records", { session_id: sessionId });
}
