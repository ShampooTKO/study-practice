import { notFound } from "next/navigation";
import { EditList } from "@/components/edit-list";
import { Header, Page } from "@/components/ui";
import { getWorkbook, listQuestions } from "@/lib/repo";

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const workbook = await getWorkbook(id).catch(() => null);
  if (!workbook) notFound();

  return (
    <Page>
      <Header
        title="問題の確認・修正"
        description="問題を開いて内容を直し、問題ごとに保存します"
        back={{ href: `/workbooks/${id}`, label: workbook.title }}
      />
      <EditList questions={await listQuestions(id)} />
    </Page>
  );
}
