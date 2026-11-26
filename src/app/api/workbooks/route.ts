import { NextResponse } from "next/server";
import { z } from "zod";
import { badRequest, handle } from "@/lib/api";
import { createWorkbook } from "@/lib/repo";
import { questionSchema } from "@/lib/schema";

const bodySchema = z.object({
  title: z.string().trim().min(1).max(200),
  source_file: z.string().max(300),
  questions: z.array(questionSchema).min(1).max(3000),
});

export function POST(request: Request) {
  return handle(async () => {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return badRequest("保存する内容に不備があります");
    const { title, source_file, questions } = parsed.data;
    return NextResponse.json({ id: await createWorkbook(title, source_file, questions) });
  });
}
