"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { QuestionEditor } from "@/components/question-editor";
import { card, input, Notice, primaryButton, smallButton } from "@/components/ui";
import { api, postJson, uploadImage } from "@/lib/client";
import type { DocxResult, PdfResult } from "@/lib/extract/schema";
import {
  fromDocxResult,
  fromPdfResult,
  mergeAnswers,
  type Draft,
  type Extracted,
} from "@/lib/import/assemble";
import { chunkBlocks } from "@/lib/import/chunk";
import type { Content } from "@/lib/types";

type Job = (previousSection: string) => Promise<{ extracted: Extracted; lastSection: string }>;
type LocalImage = { blob: Blob; url: string };

const toLocalImage = (blob: Blob): LocalImage => ({ blob, url: URL.createObjectURL(blob) });

export function Importer() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [phase, setPhase] = useState<"select" | "running" | "stopped" | "review">("select");
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [saving, setSaving] = useState(false);
  // 画像は保存するまでブラウザ内に保持する(キー → データと表示用URL)
  const [images, setImages] = useState(new Map<string, LocalImage>());

  // 失敗しても完了した範囲をやり直さないよう、処理状況を保持する
  const work = useRef<{ jobs: Job[]; results: Extracted[]; section: string }>({
    jobs: [],
    results: [],
    section: "",
  });

  const imageUrl = (src: string) => images.get(src)?.url;

  async function addImage(blob: File) {
    const key = `img:added-${crypto.randomUUID()}`;
    const image = toLocalImage(blob);
    setImages((prev) => new Map(prev).set(key, image));
    return key;
  }

  async function prepare(source: File): Promise<Job[]> {
    const name = source.name.toLowerCase();

    if (name.endsWith(".docx")) {
      const { parseDocx } = await import("@/lib/import/docx");
      const parsed = await parseDocx(source);
      setWarnings(parsed.warnings);
      setImages(new Map([...parsed.images].map(([key, blob]) => [key, toLocalImage(blob)])));
      if (parsed.blocks.length === 0) throw new Error("文書に読み取れる内容がありません");
      return chunkBlocks(parsed.blocks).map((chunk, i) => async (previousSection) => {
        const result = await postJson<DocxResult>("/api/extract/docx", {
          ...chunk,
          previousSection,
        });
        return {
          extracted: fromDocxResult(result, parsed.blocks, chunk, `c${i}`),
          lastSection: result.last_section.slice(0, 200),
        };
      });
    }

    if (name.endsWith(".pdf")) {
      const { splitPdf } = await import("@/lib/import/pdf");
      const chunks = await splitPdf(await source.arrayBuffer());
      setImages(new Map());
      setWarnings([
        "PDFの図・グラフは自動では取り込めません。必要な問題には画像を追加してください。",
      ]);
      return chunks.map((chunk, i) => async (previousSection) => {
        const query = new URLSearchParams({
          target: String(chunk.targetPages),
          section: previousSection,
        });
        const result = await api<PdfResult>(`/api/extract/pdf?${query}`, {
          method: "POST",
          headers: { "Content-Type": "application/pdf" },
          body: new Blob([chunk.bytes as BlobPart], { type: "application/pdf" }),
        });
        return {
          extracted: fromPdfResult(result, chunk.targetPages, `c${i}`),
          lastSection: result.last_section.slice(0, 200),
        };
      });
    }

    throw new Error(
      "Word(.docx)かPDFを選んでください。古い形式(.doc)はWordで.docxに保存し直してください。"
    );
  }

  function finish() {
    const merged = mergeAnswers(work.current.results);
    if (merged.length === 0) {
      setError("選択式の問題が見つかりませんでした");
      setPhase("select");
      return;
    }
    setDrafts(merged);
    setPhase("review");
  }

  async function runJobs() {
    setPhase("running");
    setError(null);
    const state = work.current;
    try {
      while (state.results.length < state.jobs.length) {
        const { extracted, lastSection } = await state.jobs[state.results.length](state.section);
        state.results.push(extracted);
        state.section = lastSection;
        setProgress({ done: state.results.length, total: state.jobs.length });
      }
      finish();
    } catch (e) {
      setError(e instanceof Error ? e.message : "読み取りに失敗しました");
      setPhase("stopped");
    }
  }

  async function start() {
    if (!file) return;
    setError(null);
    setWarnings([]);
    setPhase("running");
    setProgress({ done: 0, total: 0 });
    try {
      const jobs = await prepare(file);
      work.current = { jobs, results: [], section: "" };
      setProgress({ done: 0, total: jobs.length });
    } catch (e) {
      setError(e instanceof Error ? e.message : "ファイルを読み込めませんでした");
      setPhase("select");
      return;
    }
    await runJobs();
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const uploaded = new Map<string, string>();
      const store = async (content: Content): Promise<Content> => {
        const out: Content = [];
        for (const segment of content) {
          if (segment.type !== "image") {
            out.push(segment);
            continue;
          }
          const image = images.get(segment.src);
          if (!image) continue;
          const name = uploaded.get(segment.src) ?? (await uploadImage(image.blob));
          uploaded.set(segment.src, name);
          out.push({ type: "image", src: name });
        }
        return out;
      };

      const questions = [];
      for (const d of drafts) {
        const choices: Content[] = [];
        for (const c of d.choices) choices.push(await store(c));
        const correct = d.correct_choice;
        questions.push({
          label: d.label,
          category: d.category,
          correct_choice: correct !== null && correct <= choices.length ? correct : null,
          body: await store(d.body),
          choices,
          explanation: await store(d.explanation),
        });
      }
      const { id } = await postJson<{ id: string }>("/api/workbooks", {
        title: title.trim() || file?.name || "問題集",
        source_file: file?.name ?? "",
        questions,
      });
      router.push(`/workbooks/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました");
      setSaving(false);
    }
  }

  if (phase === "review") {
    const hasProblem = (d: Draft) =>
      d.correct_choice === null || d.choices.length < 2 || d.notices.length > 0;
    const problems = drafts.filter(hasProblem).length;
    const missing = drafts.filter((d) => d.correct_choice === null).length;
    return (
      <div className="flex flex-col gap-3">
        <div className={`${card} p-4 text-sm`}>
          <label className="flex flex-col gap-1 text-zinc-500">
            問題集の名前
            <input
              className={input}
              value={title}
              maxLength={200}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <p className="mt-2">
            {drafts.length}問を読み取りました。正答未設定 {missing}問。
          </p>
          <p className="text-xs text-zinc-500">
            内容と正答を確認して保存してください(保存後も修正できます)。
          </p>
          <label className="mt-2 flex items-center gap-2">
            <input
              type="checkbox"
              checked={onlyProblems}
              onChange={(e) => setOnlyProblems(e.target.checked)}
            />
            確認が必要な問題だけ表示({problems}問)
          </label>
        </div>
        {warnings.map((w) => (
          <Notice key={w}>{w}</Notice>
        ))}
        {drafts.map((draft) => (
          // 絞り込みで編集中の状態が失われないよう、非表示にするだけにする
          <div key={draft.key} hidden={onlyProblems && !hasProblem(draft)}>
            <QuestionEditor
              value={draft}
              notices={draft.notices}
              imageUrl={imageUrl}
              addImage={addImage}
              onChange={(next) =>
                setDrafts((prev) =>
                  prev.map((d) => (d.key === draft.key ? { ...d, ...next } : d))
                )
              }
              actions={
                <button
                  type="button"
                  className={smallButton}
                  onClick={() => setDrafts((prev) => prev.filter((d) => d.key !== draft.key))}
                >
                  この問題を取り込まない
                </button>
              }
            />
          </div>
        ))}
        <div className="sticky bottom-0 flex flex-col gap-2 bg-zinc-50 py-3">
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="button"
            className={primaryButton}
            disabled={saving || drafts.length === 0}
            onClick={save}
          >
            {saving ? "保存中…" : `${drafts.length}問を保存する`}
          </button>
        </div>
      </div>
    );
  }

  const running = phase === "running";
  return (
    <div className="flex flex-col gap-4">
      <label className={`${card} flex flex-col gap-2 p-4 text-sm`}>
        <span className="font-semibold">ファイル(Word .docx / PDF)</span>
        <input
          type="file"
          accept=".docx,.pdf"
          disabled={running}
          onChange={(e) => {
            const next = e.target.files?.[0] ?? null;
            setFile(next);
            setTitle(next?.name.replace(/\.(docx|pdf)$/i, "") ?? "");
            setPhase("select");
            setError(null);
            setWarnings([]);
          }}
        />
      </label>

      {warnings.map((w) => (
        <Notice key={w}>{w}</Notice>
      ))}

      {running && (
        <div className={`${card} p-4 text-sm`} role="status">
          <p>
            {progress.total
              ? `AIが読み取り中… ${progress.done} / ${progress.total}`
              : "ファイルを解析中…"}
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-200">
            <div
              className="h-full bg-zinc-900 transition-all"
              style={{
                width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%`,
              }}
            />
          </div>
          <p className="mt-2 text-xs text-zinc-500">
            1区切りに数分かかることがあります。この画面を開いたままにしてください。
          </p>
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {phase === "stopped" ? (
        <>
          <button type="button" className={primaryButton} onClick={runJobs}>
            失敗した所から再試行({progress.done} / {progress.total} 完了)
          </button>
          {progress.done > 0 && (
            <button type="button" className={smallButton} onClick={finish}>
              読み取れた分だけで確認に進む
            </button>
          )}
        </>
      ) : (
        <button
          type="button"
          className={primaryButton}
          disabled={!file || running}
          onClick={start}
        >
          読み取りを開始
        </button>
      )}
    </div>
  );
}
