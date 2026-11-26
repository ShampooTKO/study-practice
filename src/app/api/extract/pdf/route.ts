import { NextResponse } from "next/server";
import { badRequest, handle } from "@/lib/api";
import { extractPdf } from "@/lib/extract/claude";
import { MAX_PDF_CHUNK } from "@/lib/import/pdf";

export const maxDuration = 300;

export function POST(request: Request) {
  return handle(async () => {
    const params = new URL(request.url).searchParams;
    const targetPages = Number(params.get("target"));
    const bytes = Buffer.from(await request.arrayBuffer());
    const isPdf = bytes.subarray(0, 5).toString() === "%PDF-";
    if (!isPdf || bytes.length > MAX_PDF_CHUNK || !Number.isInteger(targetPages) || targetPages < 1) {
      return badRequest();
    }
    return NextResponse.json(
      await extractPdf({
        data: bytes.toString("base64"),
        targetPages,
        previousSection: (params.get("section") ?? "").slice(0, 200),
      })
    );
  });
}
