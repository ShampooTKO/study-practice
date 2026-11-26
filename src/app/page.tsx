import Link from "next/link";
import { startSession } from "@/app/actions";
import { card, cardButton, Header, Notice, Page, primaryButton } from "@/components/ui";
import { listWrongQuestions } from "@/lib/quiz";
import { listWorkbooks } from "@/lib/repo";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { notice } = await searchParams;
  const [workbooks, wrong] = await Promise.all([listWorkbooks(), listWrongQuestions()]);

  return (
    <Page>
      <Header title="問題演習" description="問題集を取り込んで演習する" />
      {notice === "empty" && <Notice>出題できる問題がありませんでした。</Notice>}

      <Link href="/import" className={primaryButton}>
        ＋ 問題集を取り込む
      </Link>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-zinc-500">問題集</h2>
        {workbooks.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-300 px-5 py-4 text-sm text-zinc-500">
            まだ問題集がありません。Word(.docx)かPDFを取り込んでください。
          </p>
        ) : (
          workbooks.map((w) => (
            <Link key={w.id} href={`/workbooks/${w.id}`} className={`${card} px-5 py-4`}>
              <p className="break-words font-semibold">{w.title}</p>
              <p className="mt-1 text-sm text-zinc-500">
                {w.total}問
                {w.practicable < w.total && `(要確認 ${w.total - w.practicable}問)`}
              </p>
            </Link>
          ))
        )}
      </section>

      {wrong.length > 0 && (
        <form action={startSession}>
          <input type="hidden" name="mode" value="wrong" />
          <button type="submit" className={cardButton}>
            <span className="font-semibold">全問題集の誤答を復習</span>
            <span className="mt-1 block text-sm text-zinc-500">
              誤答したままの{wrong.length}問から最大5問
            </span>
          </button>
        </form>
      )}
    </Page>
  );
}
