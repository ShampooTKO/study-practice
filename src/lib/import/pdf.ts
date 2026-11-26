import { PDFDocument } from "pdf-lib";

// ホスティング(Vercel)のリクエスト上限4.5MBに収まる大きさにする
export const MAX_PDF_CHUNK = 4 * 1024 * 1024;
const TARGET_PAGES = 3;

export type PdfChunk = { bytes: Uint8Array; targetPages: number; firstPage: number; lastPage: number };

/** ブラウザでPDFを数ページずつに分割する。末尾の1ページは続きの参照用 */
export async function splitPdf(data: ArrayBuffer): Promise<PdfChunk[]> {
  const source = await PDFDocument.load(data).catch((e: Error) => {
    throw new Error(
      /encrypt/i.test(e.message)
        ? "このPDFは保護(暗号化)されているため読み込めません"
        : "PDFを読み込めませんでした"
    );
  });
  const total = source.getPageCount();
  const chunks: PdfChunk[] = [];

  for (let start = 0; start < total; ) {
    let target = Math.min(TARGET_PAGES, total - start);
    let bytes: Uint8Array;
    for (;;) {
      const end = Math.min(start + target + 1, total);
      const part = await PDFDocument.create();
      const pages = await part.copyPages(
        source,
        Array.from({ length: end - start }, (_, i) => start + i)
      );
      pages.forEach((p) => part.addPage(p));
      bytes = await part.save();
      if (bytes.length <= MAX_PDF_CHUNK) break;
      if (target === 1) {
        throw new Error(
          `${start + 1}ページ目付近の容量が大きすぎます。PDFを圧縮してから取り込んでください`
        );
      }
      target -= 1;
    }
    chunks.push({ bytes, targetPages: target, firstPage: start + 1, lastPage: start + target });
    start += target;
  }
  return chunks;
}
