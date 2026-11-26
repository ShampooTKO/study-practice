export type Table = "workbooks" | "questions" | "sessions" | "answer_records" | "analysis_notes";

/** 値が配列ならIN条件、nullならIS NULL */
export type Where = Record<string, string | number | null | string[]>;

export type Row = Record<string, unknown>;

export interface Store {
  /** 条件に合う行を全件返す(順序は保証しない) */
  select<T>(table: Table, where?: Where, columns?: string): Promise<T[]>;
  insert<T>(table: Table, rows: Row[]): Promise<T[]>;
  update(table: Table, where: Where, patch: Row): Promise<void>;
  upsert(table: Table, row: Row, conflictColumn: string): Promise<void>;
  remove(table: Table, where: Where): Promise<void>;
  putImage(name: string, bytes: Uint8Array, mime: string): Promise<void>;
  getImage(name: string): Promise<Uint8Array | null>;
  removeImages(names: string[]): Promise<void>;
}
