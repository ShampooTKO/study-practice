import JSZip from "jszip";
import mammoth from "mammoth";
import { htmlToBlocks, type Block } from "./html-blocks";
import { IMAGE_TYPES } from "@/lib/schema";

export type ParsedDocx = {
  blocks: Block[];
  /** キーは画像ブロックの src(img:N) */
  images: Map<string, Blob>;
  warnings: string[];
};

/** ブラウザでWord(.docx)を読み取り、ブロック列と画像に分解する */
export async function parseDocx(file: File): Promise<ParsedDocx> {
  const arrayBuffer = await file.arrayBuffer();
  const images = new Map<string, Blob>();
  let unsupported = 0;

  const { value: html } = await mammoth.convertToHtml(
    { arrayBuffer },
    {
      styleMap: ["u => u"],
      convertImage: mammoth.images.imgElement(async (image) => {
        if (!IMAGE_TYPES[image.contentType]) {
          unsupported += 1;
          return { src: "" };
        }
        const key = `img:${images.size + 1}`;
        const data = await image.readAsArrayBuffer();
        images.set(key, new Blob([data as ArrayBuffer], { type: image.contentType }));
        return { src: key };
      }),
    }
  );

  const warnings: string[] = [];
  if (unsupported > 0) {
    warnings.push(
      `表示できない形式の画像(EMF/WMFなど)が${unsupported}個あり、取り込めません。必要な図はPNGにして後から追加してください。`
    );
  }

  // mammothが読み飛ばす要素は、黙って欠落しないよう知らせる
  const xml = await (await JSZip.loadAsync(arrayBuffer)).file("word/document.xml")?.async("string");
  const equations = xml?.match(/<m:oMath[ >]/g)?.length ?? 0;
  if (equations > 0) {
    warnings.push(
      `Wordの数式機能で書かれた数式が${equations}個あり、取り込めません。該当の問題は内容を確認してください(画像化すれば取り込めます)。`
    );
  }
  if (xml?.includes("<w:txbxContent")) {
    warnings.push("テキストボックス内の文字は取り込めない場合があります。内容を確認してください。");
  }

  return { blocks: htmlToBlocks(html), images, warnings };
}
