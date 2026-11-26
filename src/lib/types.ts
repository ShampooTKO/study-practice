export type Mark = "b" | "u" | "sup" | "sub";
export type Run = { t: string; m?: Mark[] };

/** 問題文・選択肢・解説を構成する要素。HTMLは保存せず、この構造だけを描画する。 */
export type Segment =
  | { type: "text"; runs: Run[] }
  | { type: "table"; rows: string[][] }
  | { type: "image"; src: string };

export type Content = Segment[];

export type QuestionInput = {
  label: string;
  category: string;
  body: Content;
  choices: Content[];
  correct_choice: number | null;
  explanation: Content;
};

export type Question = QuestionInput & { id: string; workbook_id: string; position: number };

export type Workbook = { id: string; title: string; source_file: string | null; created_at: string };

export type SessionMode = "category" | "whole" | "wrong";

export type Session = {
  id: string;
  mode: SessionMode;
  workbook_id: string | null;
  question_ids: string[];
  started_at: string;
  ended_at: string | null;
  elapsed_seconds: number | null;
  total_count: number;
  correct_count: number;
};

export type AnswerRecord = {
  id: string;
  session_id: string;
  question_id: string;
  selected_choice: number;
  correct_choice: number;
  is_correct: boolean;
  answered_at: string;
};

export type Note = { id: string; question_id: string; note_text: string; updated_at: string };

export const MAX_CHOICES = 20;
export const UNCATEGORIZED = "分類なし";

export const categoryName = (category: string) => category || UNCATEGORIZED;

/** 正答が設定され、選択肢が2つ以上ある問題だけを出題する */
export function isPracticable(q: { choices: unknown[]; correct_choice: number | null }) {
  return (
    q.choices.length >= 2 && q.correct_choice !== null && q.correct_choice <= q.choices.length
  );
}
