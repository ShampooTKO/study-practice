import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { badRequest, handle } from "@/lib/api";
import { IMAGE_TYPES } from "@/lib/schema";
import { getStore } from "@/lib/store";

const MAX_IMAGE = 4 * 1024 * 1024;

export function POST(request: Request) {
  return handle(async () => {
    const mime = request.headers.get("content-type") ?? "";
    const extension = IMAGE_TYPES[mime];
    if (!extension) return badRequest("対応していない画像形式です");
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAX_IMAGE) return badRequest("画像が大きすぎます");
    const name = `${randomUUID()}.${extension}`;
    await getStore().putImage(name, bytes, mime);
    return NextResponse.json({ name });
  });
}
