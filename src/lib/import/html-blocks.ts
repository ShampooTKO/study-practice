import type { Mark, Run, Segment } from "@/lib/types";

/** 取り込んだ文書を構成する最小単位。AIには番号付きで渡し、番号で参照させる。 */
export type Block = { id: number; segment: Segment; kind?: "heading" | "list" };

const MARK_TAGS: Record<string, Mark> = { strong: "b", u: "u", sup: "sup", sub: "sub" };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decode(text: string): string {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, name: string) => {
    if (name[0] === "#") {
      const hex = name[1].toLowerCase() === "x";
      const code = parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10);
      return Number.isNaN(code) ? all : String.fromCodePoint(code);
    }
    return ENTITIES[name.toLowerCase()] ?? all;
  });
}

/**
 * mammothが出力するHTMLをブロック列に変換する。
 * 入力はmammoth生成の整形式HTMLに限るため、軽量な字句解析で処理する。
 */
export function htmlToBlocks(html: string): Block[] {
  const blocks: Block[] = [];
  const marks: Mark[] = [];
  let runs: Run[] = [];
  let listDepth = 0;
  let heading = false;
  let table: { depth: number; rows: string[][]; cell: string; images: string[] } | null = null;

  const push = (segment: Segment, kind?: Block["kind"]) =>
    blocks.push({ id: blocks.length + 1, segment, ...(kind ? { kind } : {}) });

  const flush = () => {
    const text = runs.map((r) => r.t).join("");
    if (text.trim()) {
      push({ type: "text", runs }, heading ? "heading" : listDepth > 0 ? "list" : undefined);
    }
    runs = [];
  };

  for (const [token] of html.matchAll(/<[^>]*>|[^<]+/g)) {
    if (token[0] !== "<") {
      const t = decode(token);
      if (table) table.cell += t;
      else runs.push(marks.length ? { t, m: [...new Set(marks)] } : { t });
      continue;
    }

    const closing = token[1] === "/";
    const name = /^<\/?\s*([a-z0-9]+)/i.exec(token)?.[1].toLowerCase() ?? "";

    if (name === "img") {
      const src = /\ssrc="([^"]*)"/.exec(token)?.[1];
      if (!src) continue;
      if (table) table.images.push(decode(src));
      else {
        flush();
        push({ type: "image", src: decode(src) });
      }
      continue;
    }

    if (name === "table") {
      if (!closing) {
        if (table) table.depth += 1;
        else {
          flush();
          table = { depth: 1, rows: [], cell: "", images: [] };
        }
      } else if (table && --table.depth === 0) {
        if (table.rows.some((r) => r.some((c) => c))) push({ type: "table", rows: table.rows });
        for (const src of table.images) push({ type: "image", src });
        table = null;
      }
      continue;
    }

    if (table) {
      if (name === "tr" && !closing) table.rows.push([]);
      else if ((name === "td" || name === "th") && closing) {
        table.rows[table.rows.length - 1]?.push(table.cell.trim());
        table.cell = "";
      } else if (name === "br" || (closing && (name === "p" || name === "li"))) {
        table.cell += "\n";
      }
      continue;
    }

    if (name in MARK_TAGS) {
      if (!closing) marks.push(MARK_TAGS[name]);
      else {
        const index = marks.lastIndexOf(MARK_TAGS[name]);
        if (index >= 0) marks.splice(index, 1);
      }
    } else if (name === "br") {
      flush();
    } else if (name === "ul" || name === "ol") {
      flush();
      listDepth += closing ? -1 : 1;
    } else if (name === "p" || name === "li") {
      flush();
    } else if (/^h[1-6]$/.test(name)) {
      flush();
      heading = !closing;
    }
  }
  flush();
  return blocks;
}
