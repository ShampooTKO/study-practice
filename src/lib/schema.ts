import { z } from "zod";
import { MAX_CHOICES } from "@/lib/types";

/** 画像の保存名。パス操作を防ぐため「UUID.拡張子」だけを許可する */
export const IMAGE_NAME = /^[0-9a-f-]{36}\.(png|jpg|gif|webp)$/;

export const IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
};

const run = z.object({ t: z.string(), m: z.array(z.enum(["b", "u", "sup", "sub"])).optional() });

const segment = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), runs: z.array(run) }),
  z.object({ type: z.literal("table"), rows: z.array(z.array(z.string())) }),
  z.object({ type: z.literal("image"), src: z.string().regex(IMAGE_NAME) }),
]);

const content = z.array(segment);

export const questionSchema = z.object({
  label: z.string().max(100),
  category: z.string().max(200),
  body: content,
  choices: z.array(content).max(MAX_CHOICES),
  correct_choice: z.number().int().min(1).max(MAX_CHOICES).nullable(),
  explanation: content,
});
