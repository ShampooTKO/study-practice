"use client";

import { useState } from "react";
import { ContentView, storedImageUrl } from "@/components/content-view";
import { card, input, smallButton } from "@/components/ui";
import { contentToText, textSegment } from "@/lib/content";
import { MAX_CHOICES, type Content, type QuestionInput } from "@/lib/types";

type ImageHandlers = {
  imageUrl?: (src: string) => string | undefined;
  /** 追加した画像を登録し、segmentのsrcに使う値を返す */
  addImage: (file: File) => Promise<string>;
};

/** スマホ幅(1行およそ16字)でも途中で切れない行数にする */
const textareaRows = (text: string) =>
  Math.min(
    12,
    text.split("\n").reduce((rows, line) => rows + Math.max(1, Math.ceil(line.length / 16)), 0)
  );

function ContentEditor({
  content,
  onChange,
  imageUrl = storedImageUrl,
  addImage,
}: ImageHandlers & { content: Content; onChange: (next: Content) => void }) {
  const [error, setError] = useState<string | null>(null);
  const replace = (index: number, next: Content) =>
    onChange(content.flatMap((s, i) => (i === index ? next : [s])));

  async function pickImage(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const src = await addImage(file);
      onChange([...content, { type: "image", src }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "画像を追加できませんでした");
    }
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      {content.map((segment, i) =>
        segment.type === "text" ? (
          <textarea
            key={i}
            className={input}
            rows={textareaRows(contentToText([segment]))}
            value={segment.runs.map((r) => r.t).join("")}
            // 編集した場合は下線などの装飾を外してプレーンテキストにする
            onChange={(e) => replace(i, [textSegment(e.target.value)])}
          />
        ) : (
          <div key={i} className="flex flex-col items-start gap-1">
            <ContentView content={[segment]} imageUrl={imageUrl} />
            <button type="button" className={smallButton} onClick={() => replace(i, [])}>
              この{segment.type === "image" ? "画像" : "表"}を削除
            </button>
          </div>
        )
      )}
      <div className="flex flex-wrap gap-2">
        {!content.some((s) => s.type === "text") && (
          <button
            type="button"
            className={smallButton}
            onClick={() => onChange([textSegment(""), ...content])}
          >
            テキストを追加
          </button>
        )}
        <label className={`${smallButton} cursor-pointer`}>
          画像を追加
          <input
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            className="hidden"
            onChange={(e) => {
              void pickImage(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

export function QuestionEditor({
  value,
  onChange,
  notices = [],
  actions,
  imageUrl,
  addImage,
}: ImageHandlers & {
  value: QuestionInput;
  onChange: (next: QuestionInput) => void;
  notices?: string[];
  actions?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const set = (patch: Partial<QuestionInput>) => onChange({ ...value, ...patch });
  const setChoice = (index: number, next: Content) =>
    set({ choices: value.choices.map((c, i) => (i === index ? next : c)) });
  const correct = value.correct_choice;

  function removeChoice(index: number) {
    const number = index + 1;
    set({
      choices: value.choices.filter((_, i) => i !== index),
      correct_choice:
        correct === null || correct === number ? null : correct > number ? correct - 1 : correct,
    });
  }

  const shared = { imageUrl, addImage };

  return (
    <div className={`${card} p-4 text-sm`}>
      <button
        type="button"
        className="flex w-full items-start gap-2 text-left"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="shrink-0 font-semibold">{value.label || "(番号なし)"}</span>
        <span className="line-clamp-2 flex-1 text-zinc-500">{contentToText(value.body)}</span>
        <span className="shrink-0 text-zinc-400">{open ? "▲" : "▼"}</span>
      </button>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1">
          <span className="text-zinc-500">正答</span>
          <select
            className={`rounded-md border p-1 ${
              correct === null ? "border-red-400 bg-red-50" : "border-zinc-300 bg-white"
            }`}
            value={correct ?? ""}
            onChange={(e) =>
              set({ correct_choice: e.target.value ? Number(e.target.value) : null })
            }
          >
            <option value="">未設定</option>
            {value.choices.map((_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
        <span className="text-xs text-zinc-400">
          {value.category || "分類なし"}・選択肢{value.choices.length}個
        </span>
      </div>

      {value.choices.length < 2 && (
        <p className="mt-2 text-xs text-red-600">選択肢が2つ未満のため出題されません</p>
      )}
      {notices.map((n) => (
        <p key={n} className="mt-2 text-xs text-amber-700">
          {n}
        </p>
      ))}

      {open && (
        <div className="mt-3 flex flex-col gap-4 border-t border-zinc-100 pt-3">
          <div className="flex gap-2">
            <label className="flex w-24 flex-col gap-1 text-zinc-500">
              番号
              <input
                className={input}
                value={value.label}
                maxLength={100}
                onChange={(e) => set({ label: e.target.value })}
              />
            </label>
            <label className="flex flex-1 flex-col gap-1 text-zinc-500">
              分類
              <input
                className={input}
                value={value.category}
                maxLength={200}
                onChange={(e) => set({ category: e.target.value })}
              />
            </label>
          </div>

          <section className="flex flex-col gap-1">
            <h3 className="font-semibold">問題文</h3>
            <ContentEditor content={value.body} onChange={(body) => set({ body })} {...shared} />
          </section>

          <section className="flex flex-col gap-3">
            <h3 className="font-semibold">選択肢</h3>
            {value.choices.map((choice, i) => (
              <div key={`${value.choices.length}-${i}`} className="flex items-start gap-2">
                <span className="mt-2 w-5 shrink-0 text-right font-semibold">{i + 1}</span>
                <ContentEditor content={choice} onChange={(next) => setChoice(i, next)} {...shared} />
                <button type="button" className={smallButton} onClick={() => removeChoice(i)}>
                  削除
                </button>
              </div>
            ))}
            {value.choices.length < MAX_CHOICES && (
              <button
                type="button"
                className={`${smallButton} self-start`}
                onClick={() => set({ choices: [...value.choices, [textSegment("")]] })}
              >
                選択肢を追加
              </button>
            )}
          </section>

          <section className="flex flex-col gap-1">
            <h3 className="font-semibold">解説(任意)</h3>
            <ContentEditor
              content={value.explanation}
              onChange={(explanation) => set({ explanation })}
              {...shared}
            />
          </section>
        </div>
      )}

      {actions && <div className="mt-3 flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
