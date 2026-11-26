import { notFound, redirect } from "next/navigation";
import { QuizClient } from "@/components/quiz-client";
import { getQuestions, getSession } from "@/lib/repo";

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession(id).catch(() => null);
  if (!session) notFound();
  if (session.ended_at) redirect(`/session/${id}/result`);

  const questions = (await getQuestions(session.question_ids)).map(
    // 正答と解説は採点前にブラウザへ渡さない
    ({ id: questionId, category, body, choices }) => ({ id: questionId, category, body, choices })
  );
  if (questions.length === 0) notFound();

  return <QuizClient sessionId={id} questions={questions} />;
}
