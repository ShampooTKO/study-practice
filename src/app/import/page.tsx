import { Importer } from "@/components/importer";
import { Header, Page } from "@/components/ui";

export default function ImportPage() {
  return (
    <Page>
      <Header
        title="問題集を取り込む"
        description="ファイルの内容はAI(Claude API)に送られて読み取られます"
        back={{ href: "/", label: "トップに戻る" }}
      />
      <Importer />
    </Page>
  );
}
