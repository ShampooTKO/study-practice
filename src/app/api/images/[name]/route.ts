import { handle, notFoundJson } from "@/lib/api";
import { IMAGE_NAME, IMAGE_TYPES } from "@/lib/schema";
import { getStore } from "@/lib/store";

export function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  return handle(async () => {
    const { name } = await params;
    const bytes = IMAGE_NAME.test(name) ? await getStore().getImage(name) : null;
    if (!bytes) return notFoundJson("画像が見つかりません");
    const extension = name.split(".").pop();
    const mime = Object.keys(IMAGE_TYPES).find((m) => IMAGE_TYPES[m] === extension)!;
    return new Response(Buffer.from(bytes), {
      headers: {
        "Content-Type": mime,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=31536000, immutable",
      },
    });
  });
}
