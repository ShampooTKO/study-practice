import { NextResponse } from "next/server";
import { ExtractionError } from "@/lib/extract/claude";

export const badRequest = (message = "不正なリクエストです") =>
  NextResponse.json({ error: message }, { status: 400 });

export const notFoundJson = (message: string) =>
  NextResponse.json({ error: message }, { status: 404 });

/** 例外をJSONのエラー応答に変換する */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (error) {
    console.error(error);
    const status = error instanceof ExtractionError ? error.status : 500;
    const message = error instanceof Error ? error.message : "処理に失敗しました";
    return NextResponse.json({ error: message }, { status });
  }
}
