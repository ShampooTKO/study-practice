"use client";

import { useState } from "react";
import { input, smallButton } from "@/components/ui";
import { postJson } from "@/lib/client";

export function NoteEditor({
  questionId,
  initialText,
}: {
  questionId: string;
  initialText: string;
}) {
  const [open, setOpen] = useState(initialText.length > 0);
  const [text, setText] = useState(initialText);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      await postJson("/api/notes", { question_id: questionId, note_text: text });
      setMessage({ ok: true, text: "保存しました" });
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : "保存に失敗しました" });
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 text-xs font-medium text-zinc-500 underline underline-offset-2"
      >
        分析メモを書く
      </button>
    );
  }

  return (
    <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setMessage(null);
        }}
        placeholder="なぜ間違えたかを書いておく"
        aria-label="分析メモ"
        rows={3}
        className={input}
      />
      <div className="mt-2 flex items-center gap-3">
        <button type="button" onClick={save} disabled={saving} className={smallButton}>
          {saving ? "保存中…" : "メモを保存"}
        </button>
        {message && (
          <span className={`text-xs ${message.ok ? "text-emerald-600" : "text-red-600"}`}>
            {message.text}
          </span>
        )}
      </div>
    </div>
  );
}
