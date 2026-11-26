import { z } from "zod";

// AIの出力形式。構造化出力で使うため、数値の範囲などの制約は付けずに受け取り側で検証する。

const ids = z.array(z.number().int());

export const docxResultSchema = z.object({
  questions: z.array(
    z.object({
      number: z.string(),
      section: z.string(),
      stem_blocks: ids,
      stem_text: z.string(),
      choices: z.array(z.object({ blocks: ids, text: z.string() })),
      answer: z.number().int(),
      explanation_blocks: ids,
    })
  ),
  answers: z.array(
    z.object({
      section: z.string(),
      number: z.string(),
      choice: z.number().int(),
      explanation_blocks: ids,
    })
  ),
  last_section: z.string(),
});

export const pdfResultSchema = z.object({
  questions: z.array(
    z.object({
      page: z.number().int(),
      number: z.string(),
      section: z.string(),
      stem: z.string(),
      choices: z.array(z.string()),
      answer: z.number().int(),
      explanation: z.string(),
      has_figure: z.boolean(),
    })
  ),
  answers: z.array(
    z.object({
      section: z.string(),
      number: z.string(),
      choice: z.number().int(),
      explanation: z.string(),
    })
  ),
  last_section: z.string(),
});

export type DocxResult = z.infer<typeof docxResultSchema>;
export type PdfResult = z.infer<typeof pdfResultSchema>;
