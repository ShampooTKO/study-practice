"use client";

import { useState } from "react";
import { QuestionEditor } from "@/components/question-editor";
import { smallButton } from "@/components/ui";
import { api, postJson, uploadImage } from "@/lib/client";
import { isPracticable, type Question, type QuestionInput } from "@/lib/types";

const toInput = (q: Question): QuestionInput => ({
  label: q.label,
  category: q.category,
  body: q.body,
  choices: q.choices,
  correct_choice: q.correct_choice,
  explanation: q.explanation,
});

function EditItem({ question, onDeleted }: { question: Question; onDeleted: () => void }) {
  const [value, setValue] = useState<QuestionInput>(() => toInput(question));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : "失敗しました" });
    } finally {
      setBusy(false);
    }
  }

  const save = () =>
    run(async () => {
      await postJson(`/api/questions/${question.id}`, value, "PUT");
      setDirty(false);
      setMessage({ ok: true, text: "保存しました" });
    });

  const remove = () =>
    run(async () => {
      await api(`/api/questions/${question.id}`, { method: "DELETE" });
      onDeleted();
    });

  return (
    <QuestionEditor
      value={value}
      addImage={uploadImage}
      onChange={(next) => {
        setValue(next);
        setDirty(true);
        setMessage(null);
      }}
      actions={
        <>
          <button type="button" className={smallButton} disabled={!dirty || busy} onClick={save}>
            保存
          </button>
          {confirming ? (
            <>
              <button
                type="button"
                className={`${smallButton} border-red-400 text-red-600`}
                disabled={busy}
                onClick={remove}
              >
                本当に削除する
              </button>
              <button type="button" className={smallButton} onClick={() => setConfirming(false)}>
                やめる
              </button>
            </>
          ) : (
            <button type="button" className={smallButton} onClick={() => setConfirming(true)}>
              問題を削除
            </button>
          )}
          {dirty && <span className="text-xs text-amber-700">未保存</span>}
          {message && (
            <span className={`text-xs ${message.ok ? "text-emerald-600" : "text-red-600"}`}>
              {message.text}
            </span>
          )}
        </>
      }
    />
  );
}

export function EditList({ questions }: { questions: Question[] }) {
  const [deleted, setDeleted] = useState<Set<string>>(new Set());
  // 絞り込み対象は開いた時点で固定し、修正中の問題が急に消えないようにする
  const [incomplete] = useState(
    () => new Set(questions.filter((q) => !isPracticable(q)).map((q) => q.id))
  );
  const [onlyIncomplete, setOnlyIncomplete] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      {incomplete.size > 0 && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={onlyIncomplete}
            onChange={(e) => setOnlyIncomplete(e.target.checked)}
          />
          出題できない問題だけ表示({incomplete.size}問)
        </label>
      )}
      {questions
        .filter((q) => !deleted.has(q.id))
        .map((q) => (
          // 絞り込みで編集中の内容が失われないよう、非表示にするだけにする
          <div key={q.id} hidden={onlyIncomplete && !incomplete.has(q.id)}>
            <EditItem
              question={q}
              onDeleted={() => setDeleted((prev) => new Set(prev).add(q.id))}
            />
          </div>
        ))}
    </div>
  );
}
