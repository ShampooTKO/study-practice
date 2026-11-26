import { notFound } from "next/navigation";
import { startSession } from "@/app/actions";
import { cardButton, Header, Page } from "@/components/ui";
import { getWorkbook, listQuestionMeta } from "@/lib/repo";
import { categoryName, isPracticable } from "@/lib/types";

export default async function CategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const workbook = await getWorkbook(id).catch(() => null);
  if (!workbook) notFound();

  const counts = new Map<string, number>();
  for (const q of (await listQuestionMeta(id)).filter(isPracticable)) {
    const name = categoryName(q.category);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const total = [...counts.values()].reduce((a, b) => a + b, 0);

  const item = (label: string, count: number, category: string | null) => (
    <form key={category ?? ""} action={startSession}>
      <input type="hidden" name="mode" value="category" />
      <input type="hidden" name="workbook_id" value={id} />
      {category !== null && <input type="hidden" name="category" value={category} />}
      <button type="submit" disabled={count === 0} className={cardButton}>
        <span className="font-semibold">{label}</span>
        <span className="ml-2 text-sm text-zinc-500">{count}問</span>
      </button>
    </form>
  );

  return (
    <Page>
      <Header
        title="① 分類別演習"
        description="選んだ範囲からランダムに最大5問出題されます"
        back={{ href: `/workbooks/${id}`, label: workbook.title }}
      />
      <div className="flex flex-col gap-3">
        {item("全ての分類", total, null)}
        {counts.size > 1 && [...counts].map(([name, count]) => item(name, count, name))}
      </div>
    </Page>
  );
}
