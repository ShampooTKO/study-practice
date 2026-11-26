import { NextResponse } from "next/server";
import { z } from "zod";
import { badRequest, handle, notFoundJson } from "@/lib/api";
import { getQuestions, getSession } from "@/lib/repo";
import { getStore } from "@/lib/store";
import { MAX_CHOICES } from "@/lib/types";

const bodySchema = z.object({
  answers: z.array(
    z.object({ question_id: z.string(), selected_choice: z.number().int().min(1).max(MAX_CHOICES) })
  ),
});

export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return badRequest();

    const session = await getSession((await params).id);
    if (!session) return notFoundJson("演習が見つかりません");
    // 再送された場合は採点し直さない
    if (session.ended_at) return NextResponse.json({ ok: true });

    const selected = new Map(parsed.data.answers.map((a) => [a.question_id, a.selected_choice]));
    const questions = await getQuestions(session.question_ids);
    const records = questions.flatMap((q) => {
      const choice = selected.get(q.id);
      if (choice === undefined || q.correct_choice === null) return [];
      return [
        {
          session_id: session.id,
          question_id: q.id,
          selected_choice: choice,
          correct_choice: q.correct_choice,
          is_correct: choice === q.correct_choice,
        },
      ];
    });
    if (records.length === 0) return badRequest("回答がありません");

    const store = getStore();
    // 前回の送信が途中で失敗していた場合に備えて入れ直す
    await store.remove("answer_records", { session_id: session.id });
    await store.insert("answer_records", records);

    const now = Date.now();
    await store.update(
      "sessions",
      { id: session.id },
      {
        ended_at: new Date(now).toISOString(),
        elapsed_seconds: Math.max(0, Math.round((now - Date.parse(session.started_at)) / 1000)),
        total_count: records.length,
        correct_count: records.filter((r) => r.is_correct).length,
      }
    );
    return NextResponse.json({ ok: true });
  });
}
