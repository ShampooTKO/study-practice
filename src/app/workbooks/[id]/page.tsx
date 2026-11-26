import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteWorkbookAction, renameWorkbookAction, startSession } from "@/app/actions";
import { card, cardButton, Header, input, Notice, Page, smallButton } from "@/components/ui";
import { listWrongQuestions } from "@/lib/quiz";
import { getWorkbook, listQuestionMeta } from "@/lib/repo";
import { isPracticable } from "@/lib/types";

export default async function WorkbookPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  const [{ id }, { notice }] = await Promise.all([params, searchParams]);
  // IDの形式が不正な場合もDBはエラーを返すため、見つからない扱いにする
  const workbook = await getWorkbook(id).catch(() => null);
  if (!workbook) notFound();
  const [questions, wrong] = await Promise.all([listQuestionMeta(id), listWrongQuestions(id)]);
  const practicable = questions.filter(isPracticable).length;
  const incomplete = questions.length - practicable;

  const hidden = (mode: string) => (
    <>
      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="workbook_id" value={id} />
    </>
  );

  return (
    <Page>
      <Header
        title={workbook.title}
        description={`${questions.length}問`}
        back={{ href: "/", label: "トップに戻る" }}
      />
      {notice === "empty" && <Notice>出題できる問題がありませんでした。</Notice>}
      {incomplete > 0 && (
        <Notice>
          {incomplete}問は正答か選択肢が不足しているため出題されません。
          <Link href={`/workbooks/${id}/edit`} className="font-semibold underline">
            問題を修正する
          </Link>
        </Notice>
      )}

      <nav className="flex flex-col gap-3">
        {practicable > 0 ? (
          <Link href={`/workbooks/${id}/category`} className={cardButton}>
            <span className="font-semibold">① 分類別演習</span>
            <span className="mt-1 block text-sm text-zinc-500">分類を選んでランダムに最大5問</span>
          </Link>
        ) : (
          <button type="button" disabled className={cardButton}>
            ① 分類別演習
          </button>
        )}

        <form action={startSession} className={`${card} px-5 py-4`}>
          {hidden("whole")}
          <p className="font-semibold">② 通し演習</p>
          <p className="mt-1 text-sm text-zinc-500">全{practicable}問を続けて解く</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="submit"
              name="order"
              value="original"
              disabled={practicable === 0}
              className={smallButton}
            >
              原本の順で始める
            </button>
            <button
              type="submit"
              name="order"
              value="shuffle"
              disabled={practicable === 0}
              className={smallButton}
            >
              分類内をシャッフル
            </button>
          </div>
        </form>

        <form action={startSession}>
          {hidden("wrong")}
          <button type="submit" disabled={wrong.length === 0} className={cardButton}>
            <span className="font-semibold">③ 誤答問題演習</span>
            <span className="mt-1 block text-sm text-zinc-500">
              {wrong.length === 0
                ? "誤答したままの問題はありません"
                : `誤答したままの${wrong.length}問から最大5問`}
            </span>
          </button>
        </form>
      </nav>

      <section className="flex flex-col gap-3 border-t border-zinc-200 pt-4">
        <h2 className="text-sm font-semibold text-zinc-500">管理</h2>
        <Link href={`/workbooks/${id}/edit`} className={cardButton}>
          問題の確認・修正
        </Link>
        <form action={renameWorkbookAction} className="flex gap-2">
          <input type="hidden" name="workbook_id" value={id} />
          <input
            name="title"
            defaultValue={workbook.title}
            maxLength={200}
            required
            className={input}
            aria-label="問題集の名前"
          />
          <button type="submit" className={`${smallButton} shrink-0`}>
            名前を変更
          </button>
        </form>
        <details className="text-sm">
          <summary className="cursor-pointer text-red-600">この問題集を削除</summary>
          <form action={deleteWorkbookAction} className="mt-2 flex flex-col items-start gap-2">
            <input type="hidden" name="workbook_id" value={id} />
            <p className="text-zinc-500">
              問題・演習履歴・分析メモもすべて削除され、元に戻せません。
            </p>
            <button type="submit" className={`${smallButton} border-red-400 text-red-600`}>
              削除する
            </button>
          </form>
        </details>
      </section>
    </Page>
  );
}
