import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ContentView } from "@/components/content-view";
import { NoteEditor } from "@/components/note-editor";
import { card, Header, Page, primaryButton } from "@/components/ui";
import { getAnswerRecords, getQuestions, getSession } from "@/lib/repo";
import { getStore } from "@/lib/store";
import { categoryName, type AnswerRecord, type Note, type Question } from "@/lib/types";

function formatElapsed(seconds: number | null) {
  if (seconds === null) return "-";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h ? `${h}時間` : ""}${m}分${seconds % 60}秒`;
}

function Detail({ question, record }: { question: Question; record: AnswerRecord }) {
  return (
    <div className="mt-3 flex flex-col gap-3 leading-relaxed">
      <ContentView content={question.body} />
      <ol className="flex flex-col gap-1">
        {question.choices.map((choice, i) => {
          const n = i + 1;
          const isCorrect = n === record.correct_choice;
          const isSelected = n === record.selected_choice;
          return (
            <li
              key={n}
              className={`flex items-start gap-2 rounded-md px-2 py-1 ${
                isCorrect
                  ? "bg-emerald-50 text-emerald-800"
                  : isSelected
                    ? "bg-red-50 text-red-700"
                    : "text-zinc-600"
              }`}
            >
              <span className="shrink-0 font-semibold">{n}.</span>
              <ContentView content={choice} />
              <span className="ml-auto shrink-0 text-xs font-semibold">
                {isCorrect ? (isSelected ? "正答・選択" : "正答") : isSelected ? "選択" : ""}
              </span>
            </li>
          );
        })}
      </ol>
      {question.explanation.length > 0 && (
        <div className="rounded-md bg-zinc-100 p-3">
          <p className="mb-1 text-xs font-semibold text-zinc-500">解説</p>
          <ContentView content={question.explanation} />
        </div>
      )}
    </div>
  );
}

export default async function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession(id).catch(() => null);
  if (!session) notFound();
  if (!session.ended_at) redirect(`/session/${id}`);

  const [questions, records] = await Promise.all([
    getQuestions(session.question_ids),
    getAnswerRecords(id),
  ]);
  const recordById = new Map(records.map((r) => [r.question_id, r]));
  const wrongIds = records.filter((r) => !r.is_correct).map((r) => r.question_id);
  const notes = wrongIds.length
    ? await getStore().select<Note>("analysis_notes", { question_id: wrongIds })
    : [];
  const noteById = new Map(notes.map((n) => [n.question_id, n.note_text]));

  const rate = session.total_count
    ? Math.round((session.correct_count / session.total_count) * 100)
    : 0;
  const back = session.workbook_id ? `/workbooks/${session.workbook_id}` : "/";

  return (
    <Page>
      <Header title="結果" />

      <section className="grid grid-cols-2 gap-3">
        <div className={`${card} p-4 text-center`}>
          <p className="text-sm text-zinc-500">正答率</p>
          <p className="mt-1 text-2xl font-bold">{rate}%</p>
          <p className="text-sm text-zinc-500">
            {session.correct_count} / {session.total_count}
          </p>
        </div>
        <div className={`${card} p-4 text-center`}>
          <p className="text-sm text-zinc-500">経過時間</p>
          <p className="mt-1 text-2xl font-bold">{formatElapsed(session.elapsed_seconds)}</p>
        </div>
      </section>

      <section className="flex flex-col gap-2">
        {questions.map((q, i) => {
          const record = recordById.get(q.id);
          if (!record) return null;
          const heading = `${i + 1}. ${categoryName(q.category)} ${q.label}`;
          if (record.is_correct) {
            return (
              <details key={q.id} className={`${card} px-4 py-3 text-sm`}>
                <summary className="flex cursor-pointer items-center justify-between gap-2">
                  <span>{heading}</span>
                  <span className="font-bold text-emerald-600">○</span>
                </summary>
                <Detail question={q} record={record} />
              </details>
            );
          }
          return (
            <div key={q.id} className={`${card} border-red-200 p-4 text-sm`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{heading}</span>
                <span className="font-bold text-red-500">×</span>
              </div>
              <Detail question={q} record={record} />
              <NoteEditor questionId={q.id} initialText={noteById.get(q.id) ?? ""} />
            </div>
          );
        })}
      </section>

      <Link href={back} className={primaryButton}>
        {session.workbook_id ? "問題集へ戻る" : "トップへ戻る"}
      </Link>
    </Page>
  );
}
