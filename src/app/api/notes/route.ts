import { NextResponse } from "next/server";
import { z } from "zod";
import { badRequest, handle } from "@/lib/api";
import { getStore } from "@/lib/store";

const bodySchema = z.object({ question_id: z.string().min(1), note_text: z.string().max(20000) });

export function POST(request: Request) {
  return handle(async () => {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return badRequest();
    await getStore().upsert(
      "analysis_notes",
      { ...parsed.data, updated_at: new Date().toISOString() },
      "question_id"
    );
    return NextResponse.json({ ok: true });
  });
}
