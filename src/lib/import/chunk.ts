import type { Block } from "./html-blocks";
import { runsToText } from "@/lib/content";

export type BlockLine = { id: number; text: string };

/** targetEnd以降の行は、問題の続きを参照するためだけに渡す */
export type Chunk = { lines: BlockLine[]; targetStart: number; targetEnd: number };

export function blockToLine({ id, segment, kind }: Block): BlockLine {
  const tag = kind === "heading" ? "(見出し) " : kind === "list" ? "(箇条書き) " : "";
  if (segment.type === "image") return { id, text: "(画像)" };
  if (segment.type === "table") {
    return { id, text: `(表)\n${segment.rows.map((r) => `  ${r.join(" | ")}`).join("\n")}` };
  }
  return { id, text: tag + runsToText(segment.runs) };
}

/**
 * 1回の抽出で出力が長くなりすぎないよう分割する。
 * lookaheadはチャンク末尾で始まる問題が途中で切れないための参照範囲。
 */
export function chunkBlocks(blocks: Block[], size = 12000, lookahead = 8000): Chunk[] {
  const lines = blocks.map(blockToLine);
  const chunks: Chunk[] = [];
  let start = 0;
  while (start < lines.length) {
    let end = start;
    for (let used = 0; end < lines.length && used < size; end += 1) used += lines[end].text.length;
    let tail = end;
    for (let used = 0; tail < lines.length && used < lookahead; tail += 1) {
      used += lines[tail].text.length;
    }
    chunks.push({
      lines: lines.slice(start, tail),
      targetStart: lines[start].id,
      targetEnd: lines[end - 1].id,
    });
    start = end;
  }
  return chunks;
}
