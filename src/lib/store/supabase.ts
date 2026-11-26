import { createClient } from "@supabase/supabase-js";
import type { Row, Store, Table, Where } from "./types";

const BUCKET = "question-images";
const PAGE = 1000; // Supabaseが1回に返す既定の最大行数
const IN_CHUNK = 100; // IN条件が長すぎるとURL長の上限を超えるため分割する

function chunks(where: Where): Where[] {
  const entry = Object.entries(where).find(([, v]) => Array.isArray(v));
  if (!entry) return [where];
  const [key, values] = entry as [string, string[]];
  const out: Where[] = [];
  for (let i = 0; i < values.length; i += IN_CHUNK) {
    out.push({ ...where, [key]: values.slice(i, i + IN_CHUNK) });
  }
  return out;
}

export function createSupabaseStore(url: string, key: string): Store {
  const client = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // supabase-jsのクエリビルダーは型が深いため、条件付与だけを緩い型で扱う
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const filter = (query: any, where: Where): any => {
    for (const [column, value] of Object.entries(where)) {
      if (Array.isArray(value)) query = query.in(column, value);
      else if (value === null) query = query.is(column, null);
      else query = query.eq(column, value);
    }
    return query;
  };
  /* eslint-enable @typescript-eslint/no-explicit-any */

  const check = (error: { message: string } | null) => {
    if (error) throw new Error(`データベースエラー: ${error.message}`);
  };

  return {
    async select<T>(table: Table, where: Where = {}, columns = "*") {
      const rows: T[] = [];
      for (const part of chunks(where)) {
        for (let from = 0; ; from += PAGE) {
          const { data, error } = await filter(client.from(table).select(columns), part)
            .order("id")
            .range(from, from + PAGE - 1);
          check(error);
          rows.push(...(data as T[]));
          if (data.length < PAGE) break;
        }
      }
      return rows;
    },
    async insert<T>(table: Table, rows: Row[]) {
      if (rows.length === 0) return [];
      const { data, error } = await client.from(table).insert(rows).select();
      check(error);
      return data as T[];
    },
    async update(table, where, patch) {
      for (const part of chunks(where)) {
        check((await filter(client.from(table).update(patch), part)).error);
      }
    },
    async upsert(table, row, conflictColumn) {
      check((await client.from(table).upsert(row, { onConflict: conflictColumn })).error);
    },
    async remove(table, where) {
      for (const part of chunks(where)) {
        check((await filter(client.from(table).delete(), part)).error);
      }
    },
    async putImage(name, bytes, mime) {
      const { error } = await client.storage.from(BUCKET).upload(name, bytes, { contentType: mime });
      check(error);
    },
    async getImage(name) {
      const { data, error } = await client.storage.from(BUCKET).download(name);
      if (error || !data) return null;
      return new Uint8Array(await data.arrayBuffer());
    },
    async removeImages(names) {
      if (names.length) check((await client.storage.from(BUCKET).remove(names)).error);
    },
  };
}
