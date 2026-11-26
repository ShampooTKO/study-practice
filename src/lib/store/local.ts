import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Row, Store, Table, Where } from "./types";

// Supabase未設定の開発環境用。JSONファイル1つに保存する(本番では使わない)。

type Db = Record<Table, Row[]>;

const empty = (): Db => ({
  workbooks: [],
  questions: [],
  sessions: [],
  answer_records: [],
  analysis_notes: [],
});

/** 親の行を消したときに子も消す(DBの on delete cascade 相当) */
const CASCADE: Partial<Record<Table, [Table, string][]>> = {
  workbooks: [
    ["questions", "workbook_id"],
    ["sessions", "workbook_id"],
  ],
  questions: [
    ["answer_records", "question_id"],
    ["analysis_notes", "question_id"],
  ],
  sessions: [["answer_records", "session_id"]],
};

/** DBの default 値に相当 */
const DEFAULTS: Partial<Record<Table, () => Row>> = {
  workbooks: () => ({ created_at: new Date().toISOString() }),
  sessions: () => ({
    started_at: new Date().toISOString(),
    ended_at: null,
    elapsed_seconds: null,
    correct_count: 0,
  }),
  answer_records: () => ({ answered_at: new Date().toISOString() }),
};

const matches = (row: Row, where: Where) =>
  Object.entries(where).every(([key, value]) =>
    Array.isArray(value) ? value.includes(row[key] as string) : (row[key] ?? null) === value
  );

let queue: Promise<unknown> = Promise.resolve();

export function createLocalStore(dir: string): Store {
  const file = path.join(dir, "db.json");
  const imageDir = path.join(dir, "images");

  const load = async (): Promise<Db> => {
    try {
      return { ...empty(), ...JSON.parse(await readFile(file, "utf-8")) };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return empty();
      throw e;
    }
  };

  /** 読み書きの競合を避けるため直列に実行する */
  const transaction = <T>(fn: (db: Db) => T, write: boolean): Promise<T> => {
    const next = queue.then(async () => {
      const db = await load();
      const result = fn(db);
      if (write) {
        await mkdir(dir, { recursive: true });
        await writeFile(`${file}.tmp`, JSON.stringify(db));
        await rename(`${file}.tmp`, file);
      }
      return result;
    });
    queue = next.catch(() => undefined);
    return next;
  };

  const removeRows = (db: Db, table: Table, where: Where) => {
    const removed = db[table].filter((r) => matches(r, where)).map((r) => r.id as string);
    db[table] = db[table].filter((r) => !matches(r, where));
    if (removed.length === 0) return;
    for (const [child, column] of CASCADE[table] ?? []) {
      removeRows(db, child, { [column]: removed });
    }
  };

  return {
    select: <T>(table: Table, where: Where = {}) =>
      transaction((db) => db[table].filter((r) => matches(r, where)) as T[], false),
    insert: <T>(table: Table, rows: Row[]) =>
      transaction((db) => {
        const created = rows.map((row) => ({ id: randomUUID(), ...DEFAULTS[table]?.(), ...row }));
        db[table].push(...created);
        return created as T[];
      }, true),
    update: (table, where, patch) =>
      transaction((db) => {
        db[table] = db[table].map((r) => (matches(r, where) ? { ...r, ...patch } : r));
      }, true),
    upsert: (table, row, conflictColumn) =>
      transaction((db) => {
        const index = db[table].findIndex((r) => r[conflictColumn] === row[conflictColumn]);
        if (index >= 0) db[table][index] = { ...db[table][index], ...row };
        else db[table].push({ id: randomUUID(), ...row });
      }, true),
    remove: (table, where) => transaction((db) => removeRows(db, table, where), true),
    async putImage(name, bytes) {
      await mkdir(imageDir, { recursive: true });
      await writeFile(path.join(imageDir, name), bytes);
    },
    async getImage(name) {
      try {
        return new Uint8Array(await readFile(path.join(imageDir, name)));
      } catch {
        return null;
      }
    },
    async removeImages(names) {
      await Promise.all(names.map((n) => rm(path.join(imageDir, n), { force: true })));
    },
  };
}
