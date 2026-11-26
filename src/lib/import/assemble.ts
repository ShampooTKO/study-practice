import type { DocxResult, PdfResult } from "@/lib/extract/schema";
import { mergeText, textSegment, textToContent } from "@/lib/content";
import { MAX_CHOICES, type Content, type QuestionInput } from "@/lib/types";
import type { Block } from "./html-blocks";

export type Draft = QuestionInput & { key: string; notices: string[] };

type Candidate = Draft & { inlineAnswer: number };

export type AnswerEntry = {
  section: string;
  number: string;
  choice: number;
  explanation: Content;
};

export type Extracted = { questions: Candidate[]; answers: AnswerEntry[] };

// 選択肢の先頭に書かれた「1.」「(ア)」「①」「A)」など
const MARKER =
  /^[\s　]*(?:[(（][0-9０-９a-zA-Zａ-ｚＡ-Ｚア-ン]{1,2}[)）]|[①-⑳]|(?:[0-9０-９]{1,2}|[a-jA-Jａ-ｊＡ-Ｊ]|[ア-コ])(?:[.．](?![0-9０-９])|[)）、:：]|[\s　]))[\s　]*/;

/** 画面で番号を付けるため、全ての選択肢に番号がある場合だけ取り除く */
export function stripMarkers(choices: Content[]): Content[] {
  const firstText = (c: Content) => (c[0]?.type === "text" ? c[0].runs[0]?.t : undefined);
  const textual = choices.filter((c) => firstText(c) !== undefined);
  if (textual.length < 2 || !textual.every((c) => MARKER.test(firstText(c)!))) return choices;
  return choices.map((c) => {
    const [head, ...rest] = c;
    if (head?.type !== "text") return c;
    const [run, ...runs] = head.runs;
    const t = run.t.replace(MARKER, "");
    // 番号だけの選択肢(図の番号など)は残す
    if (!t && runs.length === 0 && rest.length === 0) return c;
    return [{ type: "text", runs: t ? [{ ...run, t }, ...runs] : runs }, ...rest];
  });
}

export function fromDocxResult(
  result: DocxResult,
  blocks: Block[],
  range: { targetStart: number; targetEnd: number },
  keyPrefix: string
): Extracted {
  const byId = new Map(blocks.map((b) => [b.id, b.segment]));
  const collect = (ids: number[]): Content =>
    mergeText(ids.flatMap((id) => byId.get(id) ?? []));

  const questions = result.questions.flatMap((q, i): Candidate[] => {
    // 参照用の範囲で始まる問題は次のチャンクで抽出されるため除く
    const used = [...q.stem_blocks, ...q.choices.flatMap((c) => c.blocks)];
    if (used.length > 0) {
      const first = Math.min(...used);
      if (first < range.targetStart || first > range.targetEnd) return [];
    }
    const stem = q.stem_text.trim() ? [textSegment(q.stem_text.trim())] : [];
    const choices = q.choices.map((c) =>
      c.blocks.length ? collect(c.blocks) : textToContent(c.text)
    );
    return [
      {
        key: `${keyPrefix}-${i}`,
        label: q.number.trim().slice(0, 100),
        category: q.section.trim().slice(0, 200),
        body: mergeText([...stem, ...collect(q.stem_blocks)]),
        choices: stripMarkers(choices.filter((c) => c.length > 0)).slice(0, MAX_CHOICES),
        correct_choice: null,
        inlineAnswer: q.answer,
        explanation: collect(q.explanation_blocks),
        notices: [],
      },
    ];
  });

  const answers = result.answers.map((a) => ({
    section: a.section,
    number: a.number,
    choice: a.choice,
    explanation: collect(a.explanation_blocks),
  }));

  return { questions, answers };
}

export function fromPdfResult(result: PdfResult, targetPages: number, keyPrefix: string): Extracted {
  const questions = result.questions
    .filter((q) => q.page <= targetPages)
    .map(
      (q, i): Candidate => ({
        key: `${keyPrefix}-${i}`,
        label: q.number.trim().slice(0, 100),
        category: q.section.trim().slice(0, 200),
        body: textToContent(q.stem),
        choices: stripMarkers(q.choices.map(textToContent).filter((c) => c.length > 0)).slice(
          0,
          MAX_CHOICES
        ),
        correct_choice: null,
        inlineAnswer: q.answer,
        explanation: textToContent(q.explanation),
        notices: q.has_figure ? ["図があります。必要なら画像を追加してください"] : [],
      })
    );
  const answers = result.answers.map((a) => ({
    section: a.section,
    number: a.number,
    choice: a.choice,
    explanation: textToContent(a.explanation),
  }));
  return { questions, answers };
}

const normalizeNumber = (value: string) => {
  const text = value.normalize("NFKC");
  return text.match(/\d+/g)?.join("-") ?? text.trim();
};

const normalizeSection = (value: string) => value.normalize("NFKC").replace(/\s/g, "");

/** 全チャンクの抽出後に、正答表と問題を番号(と分類)で対応付ける */
export function mergeAnswers(chunks: Extracted[]): Draft[] {
  const questions = chunks.flatMap((c) => c.questions);
  const answers = chunks.flatMap((c) => c.answers);
  const matched = new Map<Candidate, AnswerEntry>();
  const guessed = new Set<Candidate>();
  const seen = new Map<string, number>();

  for (const answer of answers) {
    const number = normalizeNumber(answer.number);
    const sameNumber = questions.filter((q) => normalizeNumber(q.label) === number);
    const section = normalizeSection(answer.section);
    const sameSection = section
      ? sameNumber.filter((q) => normalizeSection(q.category) === section)
      : [];

    if (sameSection.length === 1) matched.set(sameSection[0], answer);
    else if (sameNumber.length === 1) matched.set(sameNumber[0], answer);
    else if (sameNumber.length > 1) {
      // 番号が章ごとに繰り返す場合は、出現順に対応させて確認を促す
      const index = seen.get(number) ?? 0;
      seen.set(number, index + 1);
      const target = sameNumber[index];
      if (target) {
        matched.set(target, answer);
        guessed.add(target);
      }
    }
  }

  return questions.map((question) => {
    const { inlineAnswer, ...draft } = question;
    const entry = matched.get(question);
    const notices = [...draft.notices];
    const valid = (n: number | undefined) =>
      n !== undefined && n >= 1 && n <= draft.choices.length ? n : null;

    const inline = valid(inlineAnswer);
    const table = valid(entry?.choice);
    if (inline && table && inline !== table) {
      notices.push(`問題横の正答(${inline})と正答表(${table})が異なります。確認してください`);
    } else if (!inline && table && guessed.has(question)) {
      notices.push("同じ番号の問題が複数あるため、正答は出現順で対応させています。確認してください");
    }
    return {
      ...draft,
      correct_choice: inline ?? table,
      explanation: draft.explanation.length ? draft.explanation : (entry?.explanation ?? []),
      notices,
    };
  });
}
