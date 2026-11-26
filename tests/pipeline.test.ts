import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import mammoth from "mammoth";
import { PDFDocument } from "pdf-lib";
import { contentToText, textToContent } from "../src/lib/content";
import { extractDocx, extractPdf } from "../src/lib/extract/claude";
import {
  fromDocxResult,
  fromPdfResult,
  mergeAnswers,
  stripMarkers,
} from "../src/lib/import/assemble";
import { chunkBlocks } from "../src/lib/import/chunk";
import { htmlToBlocks } from "../src/lib/import/html-blocks";
import { splitPdf } from "../src/lib/import/pdf";
import { latestWrongIds, shuffleWithinCategories } from "../src/lib/quiz-logic";
import { createWorkbook, deleteQuestion, listQuestions, updateQuestion } from "../src/lib/repo";
import { getStore } from "../src/lib/store";
import { createLocalStore } from "../src/lib/store/local";
import { startFakeClaude } from "./fake-claude";
import { sampleDocx } from "./sample-docx";

async function sampleBlocks() {
  const { value } = await mammoth.convertToHtml(
    { buffer: await sampleDocx() },
    {
      styleMap: ["u => u"],
      convertImage: mammoth.images.imgElement(async () => ({ src: "img:1" })),
    }
  );
  return htmlToBlocks(value);
}

test("Wordを見出し・画像・表・改行を保ったブロックに分解する", async () => {
  const blocks = await sampleBlocks();
  assert.equal(blocks[0].kind, "heading");
  assert.ok(blocks.some((b) => b.segment.type === "image"));
  assert.ok(blocks.some((b) => b.segment.type === "table" && b.segment.rows[1][0] === "A"));
  const texts = blocks.map((b) => contentToText([b.segment]));
  assert.ok(texts.includes("② CO2"), "改行で区切られた選択肢は別ブロックになる");
  const sup = blocks.flatMap((b) => (b.segment.type === "text" ? b.segment.runs : []));
  assert.ok(sup.some((r) => r.t === "2" && r.m?.includes("sup")));
});

test("取り込み全体: AIへの依頼から正答表の対応付けまで", async () => {
  const fake = await startFakeClaude();
  process.env.ANTHROPIC_API_KEY = "test-key";
  process.env.ANTHROPIC_BASE_URL = fake.url;
  try {
    const blocks = await sampleBlocks();
    const [chunk, ...rest] = chunkBlocks(blocks);
    assert.equal(rest.length, 0);

    const result = await extractDocx({ ...chunk, previousSection: "" });
    const body = fake.requests[0].body as {
      model: string;
      stream: boolean;
      fallbacks: string;
      output_config: { effort: string; format: { type: string; schema: object } };
    };
    assert.equal(body.model, "claude-opus-5-5");
    assert.equal(body.stream, true);
    assert.equal(body.fallbacks, "default");
    assert.equal(body.output_config.effort, "medium");
    assert.equal(body.output_config.format.type, "json_schema");
    // 構造化出力が受け付けない制約がスキーマに残っていないこと
    assert.doesNotMatch(JSON.stringify(body.output_config.format.schema), /"(minimum|maximum)":/);
    assert.match(String(fake.requests[0].headers["anthropic-beta"]), /server-side-fallback/);

    const questions = mergeAnswers([fromDocxResult(result, blocks, chunk, "c0")]);
    assert.deepEqual(
      questions.map((q) => [q.category, q.label, q.correct_choice]),
      [
        ["第1章 算数", "問1", 2],
        ["第1章 算数", "問2", 1],
        ["第2章 理科", "問1", 1],
      ]
    );
    assert.deepEqual(questions[0].choices.map(contentToText), ["10", "20", "30", "40"]);
    assert.deepEqual(questions[2].choices.map(contentToText), ["H2O", "CO2", "O2"]);
    assert.ok(questions[0].body.some((s) => s.type === "image"));
    assert.ok(questions[1].body.some((s) => s.type === "table"));
  } finally {
    fake.close();
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_BASE_URL;
  }
});

test("PDF取り込み: PDFを渡して問題と正答表を対応付ける", async () => {
  const fake = await startFakeClaude();
  process.env.ANTHROPIC_API_KEY = "test-key";
  process.env.ANTHROPIC_BASE_URL = fake.url;
  try {
    const result = await extractPdf({ data: "JVBERi0=", targetPages: 3, previousSection: "" });
    const body = fake.requests[0].body as {
      messages: { content: { type: string; source?: { media_type: string; data: string } }[] }[];
    };
    assert.equal(body.messages[0].content[0].type, "document");
    assert.equal(body.messages[0].content[0].source?.media_type, "application/pdf");
    assert.equal(body.messages[0].content[0].source?.data, "JVBERi0=");

    const questions = mergeAnswers([fromPdfResult(result, 3, "c0")]);
    assert.deepEqual(
      questions.map((q) => [q.label, q.correct_choice]),
      [["1", 2], ["2", 1]]
    );
    assert.deepEqual(questions[0].choices.map(contentToText), ["大阪", "東京", "京都"]);
    assert.equal(contentToText(questions[0].explanation), "首都は東京です。");
    assert.ok(questions[1].body.some((s) => s.type === "table"));
    assert.equal(questions[1].notices.length, 1);
  } finally {
    fake.close();
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_BASE_URL;
  }
});

test("共有している画像は、最後に参照する問題が消えるまで残す", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "study-"));
  const cwd = process.cwd();
  process.chdir(dir);
  try {
    const store = getStore();
    await store.putImage("shared.png", new Uint8Array([1]), "image/png");
    await store.putImage("own.png", new Uint8Array([2]), "image/png");
    const image = (src: string) => ({ type: "image" as const, src });
    const question = (body: ReturnType<typeof image>[]) => ({
      label: "",
      category: "",
      body,
      choices: [],
      correct_choice: null,
      explanation: [],
    });
    const id = await createWorkbook("t", "", [
      question([image("shared.png"), image("own.png")]),
      question([image("shared.png")]),
    ]);
    const [first, second] = await listQuestions(id);

    await updateQuestion(first.id, question([image("shared.png")]));
    assert.equal(await store.getImage("own.png"), null, "外した画像は消える");

    await deleteQuestion(first.id);
    assert.ok(await store.getImage("shared.png"), "他の問題が使う画像は残る");

    await deleteQuestion(second.id);
    assert.equal(await store.getImage("shared.png"), null);
  } finally {
    process.chdir(cwd);
    await rm(dir, { recursive: true, force: true });
  }
});

test("分割: 対象範囲は重複せず全体を覆う", () => {
  const blocks = Array.from({ length: 100 }, (_, i) => ({
    id: i + 1,
    segment: { type: "text" as const, runs: [{ t: "あ".repeat(500) }] },
  }));
  const chunks = chunkBlocks(blocks, 5000, 2000);
  assert.equal(chunks[0].targetStart, 1);
  assert.equal(chunks.at(-1)!.targetEnd, 100);
  chunks.slice(1).forEach((c, i) => assert.equal(c.targetStart, chunks[i].targetEnd + 1));
  assert.ok(chunks[0].lines.at(-1)!.id > chunks[0].targetEnd, "続きの参照範囲がある");
});

test("選択肢の番号は全部に付いている場合だけ除く", () => {
  const strip = (items: string[]) =>
    stripMarkers(items.map(textToContent)).map(contentToText);
  assert.deepEqual(strip(["1. 東京", "2. 大阪"]), ["東京", "大阪"]);
  assert.deepEqual(strip(["(ア) 正しい", "(イ) 誤り"]), ["正しい", "誤り"]);
  assert.deepEqual(strip(["3.14", "2.71"]), ["3.14", "2.71"]);
  assert.deepEqual(strip(["1. 東京", "大阪"]), ["1. 東京", "大阪"]);
  assert.deepEqual(strip(["1", "2"]), ["1", "2"]);
});

test("PDF抽出の表記法を表に変換する", () => {
  const content = textToContent("次の表\n| a | b |\n|---|---|\n| 1 | 2 |\n以上");
  assert.deepEqual(content[1], { type: "table", rows: [["a", "b"], ["1", "2"]] });
  assert.equal(content.length, 3);
});

test("PDFは対象ページが重ならないように分割する", async () => {
  const doc = await PDFDocument.create();
  for (let i = 0; i < 8; i += 1) doc.addPage();
  const chunks = await splitPdf((await doc.save()).buffer as ArrayBuffer);
  assert.deepEqual(
    chunks.map((c) => [c.firstPage, c.lastPage, c.targetPages]),
    [[1, 3, 3], [4, 6, 3], [7, 8, 2]]
  );
});

test("誤答は直近の回答で判定する", () => {
  const record = (question_id: string, is_correct: boolean, second: number) => ({
    question_id,
    is_correct,
    answered_at: `2026-01-01T00:00:0${second}Z`,
  });
  const wrong = latestWrongIds([
    record("a", true, 2),
    record("a", false, 1),
    record("b", true, 1),
    record("b", false, 2),
  ]);
  assert.deepEqual([...wrong], ["b"]);
});

test("シャッフルしても分類の並びは保つ", () => {
  const items = ["x", "x", "y", "y", "x"].map((category, id) => ({ category, id }));
  assert.deepEqual(
    shuffleWithinCategories(items).map((i) => i.category),
    ["x", "x", "x", "y", "y"]
  );
});

test("ローカル保存: 問題集を消すと関連データも消える", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "study-"));
  try {
    const store = createLocalStore(dir);
    const [book] = await store.insert<{ id: string }>("workbooks", [{ title: "t" }]);
    const [question] = await store.insert<{ id: string }>("questions", [{ workbook_id: book.id }]);
    await store.upsert("analysis_notes", { question_id: question.id, note_text: "1" }, "question_id");
    await store.upsert("analysis_notes", { question_id: question.id, note_text: "2" }, "question_id");
    assert.equal((await store.select("analysis_notes")).length, 1);
    await store.remove("workbooks", { id: book.id });
    assert.equal((await store.select("questions")).length, 0);
    assert.equal((await store.select("analysis_notes")).length, 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
