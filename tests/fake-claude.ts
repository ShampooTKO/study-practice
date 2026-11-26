import { createServer } from "node:http";
import type { DocxResult, PdfResult } from "../src/lib/extract/schema";

// Claude APIの代わりに応答するテスト用サーバー。
// Wordは sample-docx.ts の文書を想定し、PDFには中身に関係なく決まった結果を返す。

export const pdfAnswer: PdfResult = {
  questions: [
    {
      page: 1,
      number: "1",
      section: "第1章 地理",
      stem: "日本の首都はどれか。",
      choices: ["ア. 大阪", "イ. 東京", "ウ. 京都"],
      answer: 0,
      explanation: "",
      has_figure: false,
    },
    {
      page: 1,
      number: "2",
      section: "第1章 地理",
      stem: "次の地図が示す地方はどれか。(図: 地図)\n| 記号 | 地方 |\n|---|---|\n| A | 北 |",
      choices: ["北海道", "九州"],
      answer: 1,
      explanation: "図の北側です。",
      has_figure: true,
    },
    // 参照用ページで始まる問題は取り込まれない
    {
      page: 4,
      number: "3",
      section: "第1章 地理",
      stem: "範囲外の問題",
      choices: ["a", "b"],
      answer: 0,
      explanation: "",
      has_figure: false,
    },
  ],
  answers: [{ section: "", number: "1", choice: 2, explanation: "首都は東京です。" }],
  last_section: "第1章 地理",
};

export function answerFor(prompt: string): DocxResult {
  const lines = prompt
    .split("\n")
    .flatMap((line) => {
      const match = /^\[(\d+)\] (.*)$/.exec(line);
      return match ? [{ id: Number(match[1]), text: match[2] }] : [];
    });
  const find = (start: string, from = 0) =>
    lines.find((l) => l.id > from && l.text.startsWith(start))!.id;

  const q1 = find("問1");
  const q2 = find("問2");
  const q3 = find("問1", q2);
  const blocks = (...ids: number[]) => ids.map((id) => ({ blocks: [id], text: "" }));

  return {
    questions: [
      {
        number: "問1",
        section: "第1章 算数",
        stem_blocks: [q1, q1 + 1],
        stem_text: "",
        choices: blocks(q1 + 2, q1 + 3, q1 + 4, q1 + 5),
        answer: 0,
        explanation_blocks: [],
      },
      {
        number: "問2",
        section: "第1章 算数",
        stem_blocks: [q2, q2 + 1],
        stem_text: "",
        choices: blocks(q2 + 2, q2 + 3),
        answer: 0,
        explanation_blocks: [],
      },
      {
        number: "問1",
        section: "第2章 理科",
        stem_blocks: [q3],
        stem_text: "",
        choices: blocks(q3 + 1, q3 + 2, q3 + 3),
        answer: 0,
        explanation_blocks: [],
      },
    ],
    answers: [
      { section: "第1章 算数", number: "1", choice: 2, explanation_blocks: [] },
      { section: "第1章 算数", number: "2", choice: 1, explanation_blocks: [] },
      { section: "第2章 理科", number: "1", choice: 1, explanation_blocks: [] },
    ],
    last_section: "正答",
  };
}

export async function startFakeClaude(port = 0) {
  const requests: { headers: Record<string, unknown>; body: Record<string, unknown> }[] = [];
  const server = createServer((request, response) => {
    let raw = "";
    request.setEncoding("utf8");
    request.on("data", (chunk) => (raw += chunk));
    request.on("end", () => {
      const body = JSON.parse(raw);
      requests.push({ headers: request.headers, body });
      const first = body.messages[0].content[0];
      const text = JSON.stringify(first.type === "document" ? pdfAnswer : answerFor(first.text));
      const events: [string, object][] = [
        [
          "message_start",
          {
            message: {
              id: "msg_test",
              type: "message",
              role: "assistant",
              model: body.model,
              content: [],
              stop_reason: null,
              stop_sequence: null,
              usage: { input_tokens: 1, output_tokens: 1 },
            },
          },
        ],
        ["content_block_start", { index: 0, content_block: { type: "text", text: "" } }],
        ["content_block_delta", { index: 0, delta: { type: "text_delta", text } }],
        ["content_block_stop", { index: 0 }],
        [
          "message_delta",
          { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 1 } },
        ],
        ["message_stop", {}],
      ];
      response.writeHead(200, { "content-type": "text/event-stream" });
      for (const [type, data] of events) {
        response.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
      }
      response.end();
    });
  });
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
  const address = server.address() as { port: number };
  return { url: `http://127.0.0.1:${address.port}`, requests, close: () => server.close() };
}
