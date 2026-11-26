import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "問題演習",
  description: "取り込んだ問題集で演習するアプリ",
  robots: { index: false, follow: false },
};

// 全ページが保存データを表示するため、ビルド時の静的生成はしない
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-zinc-50 text-zinc-900">{children}</body>
    </html>
  );
}
