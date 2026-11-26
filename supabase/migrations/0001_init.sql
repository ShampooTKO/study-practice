-- 問題演習アプリ 初期スキーマ(Supabaseの SQL Editor に全文を貼り付けて実行する)
-- 単一利用者向け。全アクセスはサーバー側の service_role(secret key)で行うため、
-- RLSを有効化してポリシーは作らない(= それ以外のキーからは一切アクセスできない)。

create extension if not exists "pgcrypto";

create table workbooks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  source_file text,
  created_at timestamptz not null default now()
);

create table questions (
  id uuid primary key default gen_random_uuid(),
  workbook_id uuid not null references workbooks (id) on delete cascade,
  position integer not null,                      -- 問題集内の並び順
  label text not null default '',                 -- 原本の問題番号
  category text not null default '',              -- 分類(章・科目など)
  body jsonb not null,                            -- 問題文(テキスト/表/画像の配列)
  choices jsonb not null,                         -- 選択肢の配列
  correct_choice smallint check (correct_choice between 1 and 20), -- 未設定はnull
  explanation jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index questions_workbook_idx on questions (workbook_id, position);

create table sessions (
  id uuid primary key default gen_random_uuid(),
  mode text not null check (mode in ('category', 'whole', 'wrong')),
  workbook_id uuid references workbooks (id) on delete cascade, -- 全問題集横断の誤答演習はnull
  question_ids jsonb not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  elapsed_seconds integer,
  total_count integer not null,
  correct_count integer not null default 0
);

create table answer_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions (id) on delete cascade,
  question_id uuid not null references questions (id) on delete cascade,
  selected_choice smallint not null,
  correct_choice smallint not null,               -- 採点時点の正答
  is_correct boolean not null,
  answered_at timestamptz not null default now(),
  unique (session_id, question_id)
);
create index answer_records_question_idx on answer_records (question_id);

create table analysis_notes (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null unique references questions (id) on delete cascade,
  note_text text not null default '',
  updated_at timestamptz not null default now()
);

alter table workbooks enable row level security;
alter table questions enable row level security;
alter table sessions enable row level security;
alter table answer_records enable row level security;
alter table analysis_notes enable row level security;

-- 問題内の画像を保存する非公開バケット
insert into storage.buckets (id, name, public)
values ('question-images', 'question-images', false)
on conflict (id) do nothing;
