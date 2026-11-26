"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ContentView } from "@/components/content-view";
import { card, Page, primaryButton, smallButton } from "@/components/ui";
import { postJson } from "@/lib/client";
import { categoryName, type Content } from "@/lib/types";

/** 正答を含めずにブラウザへ渡す問題 */
export type QuizQuestion = {
  id: string;
  category: string;
  body: Content;
  choices: Content[];
};

export function QuizClient({
  sessionId,
  questions,
}: {
  sessionId: string;
  questions: QuizQuestion[];
}) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const current = questions[index];
  const selected = answers[current.id];
  const isLast = index === questions.length - 1;

  function move(next: number) {
    setIndex(next);
    window.scrollTo(0, 0);
  }

  async function goNext() {
    if (!isLast) {
      move(index + 1);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await postJson(`/api/sessions/${sessionId}/submit`, {
        answers: Object.entries(answers).map(([question_id, selected_choice]) => ({
          question_id,
          selected_choice,
        })),
      });
      router.push(`/session/${sessionId}/result`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "採点に失敗しました");
      setSubmitting(false);
    }
  }

  return (
    <Page>
      <header className="flex items-center justify-between gap-3 text-sm text-zinc-500">
        <span className="truncate">{categoryName(current.category)}</span>
        <span className="shrink-0">
          {index + 1} / {questions.length}
        </span>
      </header>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
        <div
          className="h-full rounded-full bg-zinc-900 transition-all"
          style={{ width: `${((index + 1) / questions.length) * 100}%` }}
        />
      </div>

      <div className={`${card} p-4 text-[15px] leading-relaxed`}>
        <ContentView content={current.body} />
      </div>

      <div className="flex flex-col gap-2">
        {current.choices.map((choice, i) => {
          const number = i + 1;
          const isSelected = selected === number;
          return (
            <button
              key={`${current.id}-${number}`}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setAnswers((prev) => ({ ...prev, [current.id]: number }))}
              className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-left text-[15px] leading-relaxed transition ${
                isSelected
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-200 bg-white active:bg-zinc-50"
              }`}
            >
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                  isSelected ? "border-white" : "border-zinc-300"
                }`}
              >
                {number}
              </span>
              <ContentView content={choice} />
            </button>
          );
        })}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="mt-auto flex items-center gap-3">
        {index > 0 && (
          <button
            type="button"
            className={smallButton}
            disabled={submitting}
            onClick={() => move(index - 1)}
          >
            前へ
          </button>
        )}
        <button
          type="button"
          className={`${primaryButton} flex-1`}
          disabled={selected === undefined || submitting}
          onClick={goNext}
        >
          {submitting ? "採点中…" : isLast ? "採点する" : "次へ"}
        </button>
      </div>
    </Page>
  );
}
