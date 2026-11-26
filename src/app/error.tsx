"use client";

import Link from "next/link";
import { primaryButton, smallButton } from "@/components/ui";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-10 text-center">
      <p className="font-semibold text-red-600">エラーが発生しました</p>
      <p className="break-words text-sm text-zinc-500">{error.message}</p>
      <button type="button" className={smallButton} onClick={reset}>
        再読み込み
      </button>
      <Link href="/" className={primaryButton}>
        トップへ戻る
      </Link>
    </main>
  );
}
