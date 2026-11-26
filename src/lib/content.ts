import type { Content, Run, Segment } from "@/lib/types";

export const textSegment = (t: string): Segment => ({ type: "text", runs: [{ t }] });

export const runsToText = (runs: Run[]) => runs.map((r) => r.t).join("");

export function contentToText(content: Content): string {
  return content
    .map((s) => {
      if (s.type === "text") return runsToText(s.runs);
      if (s.type === "table") return s.rows.map((r) => r.join(" | ")).join("\n");
      return "[画像]";
    })
    .join("\n");
}

/** 隣り合うテキスト要素を改行でつないで1つにまとめる */
export function mergeText(content: Content): Content {
  const out: Content = [];
  for (const segment of content) {
    const last = out[out.length - 1];
    if (segment.type === "text" && last?.type === "text") {
      last.runs.push({ t: "\n" }, ...segment.runs);
    } else {
      out.push(segment.type === "text" ? { type: "text", runs: [...segment.runs] } : segment);
    }
  }
  return out;
}

/** プレーンテキスト中の「| a | b |」形式の行を表に変換する(PDF抽出結果用) */
export function textToContent(text: string): Content {
  const out: Content = [];
  let lines: string[] = [];
  let rows: string[][] = [];
  const flushText = () => {
    const joined = lines.join("\n").trim();
    if (joined) out.push(textSegment(joined));
    lines = [];
  };
  const flushTable = () => {
    if (rows.length) out.push({ type: "table", rows });
    rows = [];
  };
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.length > 1 && trimmed.startsWith("|") && trimmed.endsWith("|")) {
      flushText();
      const cells = trimmed.slice(1, -1).split("|").map((c) => c.trim());
      // 見出し区切り行(|---|---|)は表の中身に含めない
      if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells);
    } else {
      flushTable();
      lines.push(line);
    }
  }
  flushText();
  flushTable();
  return out;
}
