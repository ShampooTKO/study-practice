import { NextResponse } from "next/server";
import { badRequest, handle } from "@/lib/api";
import { deleteQuestion, updateQuestion } from "@/lib/repo";
import { questionSchema } from "@/lib/schema";

type Context = { params: Promise<{ id: string }> };

export function PUT(request: Request, { params }: Context) {
  return handle(async () => {
    const parsed = questionSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return badRequest("保存する内容に不備があります");
    await updateQuestion((await params).id, parsed.data);
    return NextResponse.json({ ok: true });
  });
}

export function DELETE(_request: Request, { params }: Context) {
  return handle(async () => {
    await deleteQuestion((await params).id);
    return NextResponse.json({ ok: true });
  });
}
