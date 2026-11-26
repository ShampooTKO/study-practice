@AGENTS.md

# study-practice

Word / PDF の問題集を取り込んで演習する単一利用者向けアプリ。概要と設定手順は README.md。

- GitHubリポジトリは公開。キー・`.env.local`・問題集データをコミットしない。
- 認証は `ACCESS_TOKEN` の非公開リンク方式(`src/proxy.ts`)。DBはサーバーから secret key でのみ操作する。
- 問題の内容は構造化データ(`src/lib/types.ts` の `Content`)で保持し、HTMLは保存・描画しない。
- Wordはブラウザでブロックに分解し、AIにはブロック番号だけを返させる(本文を書き写させない)。PDFは数ページずつ分割して送る。
- AIは正答を推測しない。文書に正答が無ければ未設定にする。
- 1つの画像を複数の問題が参照することがある。画像は参照が無くなった時だけ削除する(`src/lib/repo.ts`)。
- テストは `tests/fake-claude.ts` を使う(実APIは呼ばない)。
