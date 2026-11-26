# study-practice(問題演習アプリ)

Word(.docx)またはPDFの問題集を取り込み、ブラウザ(スマホ可)で演習する個人用アプリです。

- **取り込み**: AI(Claude API)が選択式の問題と正答表を読み取ります。保存前に画面で確認・修正できます。
- **① 分類別演習**: 章・科目などを選び、ランダムに最大5問
- **② 通し演習**: 問題集の全問を、原本の順または分類内シャッフルで
- **③ 誤答問題演習**: 直近の回答が誤りだった問題を最大5問
- **分析メモ**: 結果画面で問題ごとにメモを残せます

対象は「選択肢(2〜20個)から正答を1つ選ぶ」問題です。

## 初期設定

必要なもの: Node.js、Supabaseアカウント、Anthropic APIキー、(公開する場合)Vercelアカウント。

### 1. Supabase(データの保存先)

1. [supabase.com](https://supabase.com) で **New project** を作成します(他のアプリとは別のプロジェクトにします)。
2. 左メニューの **SQL Editor** を開き、[supabase/migrations/0001_init.sql](supabase/migrations/0001_init.sql) の全文を貼り付けて **Run** します。`Success` と表示されれば完了です。
3. **Project Settings > API Keys** で次の2つを控えます。
   - Project URL(`https://xxxx.supabase.co`)
   - **Secret key**(`sb_secret_...`)。publishable / anon キーではありません。

全テーブルで RLS を有効にし、ポリシーは作っていません。secret key を持つサーバーだけがアクセスできます。

### 2. Anthropic APIキー(問題の読み取り)

[platform.claude.com](https://platform.claude.com) の **API Keys** でキーを作成します。API利用料は従量課金で、事前にクレジットの購入が必要です(Claudeの月額プランとは別です)。

### 3. 環境変数

`.env.local.example` をコピーして `.env.local` を作り、値を入れます。

| 名前 | 内容 |
| --- | --- |
| `SUPABASE_URL` | SupabaseのProject URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabaseのsecret key |
| `ANTHROPIC_API_KEY` | AnthropicのAPIキー |
| `ANTHROPIC_MODEL` | 省略可。未指定は `claude-opus-5-5` |
| `ACCESS_TOKEN` | 自分で決める32文字以上のランダム文字列 |

`ACCESS_TOKEN` の生成:

```bash
node -e "console.log(require('crypto').randomBytes(30).toString('base64url'))"
```

**このリポジトリは公開されています。** `.env.local`、キー、問題集のファイルはコミットしないでください。

### 4. ローカルで起動

```bash
npm install
```

```bash
npm run dev
```

`http://localhost:3000/?t=(ACCESS_TOKENの値)` を開きます。一度開くとCookieに保存され、以後は `?t=` が不要です。トークンが違う場合は `Not Found` と表示されます。

Supabaseの2つの環境変数が空の場合、開発時に限り `.localdata/` フォルダに保存します(動作確認用)。

### 5. Vercelで公開

1. このリポジトリにコードがpushされていることを確認します(空のリポジトリを取り込むと404になります)。
2. Vercelの **Add New > Project** で `study-practice` を **Import** します。
3. **Framework Preset** が `Next.js` であることを確認します。
4. **Environment Variables** に上の表の値を登録して **Deploy** します。
5. `https://(割り当てられたドメイン)/?t=(ACCESS_TOKEN)` を開きます。このURLを知っている人は誰でも利用できるため、共有しないでください。

環境変数を後から変更した場合は **Redeploy** が必要です。

## 取り込みについて

### 読み取りを正確にするコツ

- 章・科目は見出しにしてください(分類になります)。
- 正答は「正答表」「解答一覧」または問題の近くに書いてください。書かれていない正答は **AIが推測せず未設定** になり、画面で指定するまで出題されません。
- 問題番号は文字として入力してください(Wordの自動番号は番号として残らないことがあります)。

### 制限

| 内容 | 対応 |
| --- | --- |
| Wordの数式(数式エディタ)・テキストボックス | 取り込まれないことがあります。画像にして貼り直すか、画面で入力します |
| WordのEMF / WMF形式の図 | 表示できません。PNGなどに変換して追加します |
| PDFの図・グラフ | 自動では取り込みません。確認画面で画像を追加します |
| PDFの本文 | AIが書き写すため、誤りがないか確認してください |
| 下線などの装飾 | 画面で文章を編集すると、その部分の装飾は外れます |
| 記述式・複数選択の問題 | 対象外です |
| 古いWord形式(.doc) | Wordで .docx に保存し直します |
| 保護されたPDF、1ページが約4MBを超えるPDF | 取り込めません |

取り込み中は画面を開いたままにしてください。途中で失敗した場合は、失敗した範囲から再試行できます。

### 費用と外部送信

- 取り込むたびに、文書の内容が Anthropic の API に送信されます(Wordは本文テキスト、PDFはページそのもの)。
- 演習・修正ではAPIを使わないため費用はかかりません。
- 料金(100万トークンあたり): `claude-opus-5-5` は入力$4 / 出力$20、`claude-sonnet-5-5` は入力$2 / 出力$10。目安は30問程度のWordで$0.2〜0.3、30ページ程度のPDFで$1前後です(見積もりであり実測ではありません。実際の使用量はAnthropicの管理画面で確認してください)。
- 安全性の判定で処理が拒否された場合に代替モデルで再実行する設定(server-side fallbacks)を有効にしています。
- 取り込む資料は、利用条件(著作権など)を確認してください。

## 開発

```bash
npm test
```

```bash
npm run lint
```

```bash
npm run build
```

テストは偽のClaude APIを使うため、費用はかかりません。
