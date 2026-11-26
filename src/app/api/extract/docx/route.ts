import { NextResponse } from "next/server";
import { z } from "zod";
import { badRequest, handle } from "@/lib/api";
import { extractDocx } from "@/lib/extract/claude";

export const maxDuration = 300;

const bodySchema = z.object({
  lines: z.array(z.object({ id: z.number().int(), text: z.string() })).min(1),
  targetStart: z.number().int(),
  targetEnd: z.number().int(),
  previousSection: z.string().max(200),
});

export function POST(request: Request) {
  return handle(async () => {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return badRequest();
    return NextResponse.json(await extractDocx(parsed.data));
  });
}
