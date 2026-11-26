/** APIを呼び出し、失敗時はサーバーのエラーメッセージを投げる */
export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = await response.json().catch(() => null);
  if (!response.ok || body === null) {
    throw new Error(body?.error ?? `通信に失敗しました(${response.status})`);
  }
  return body as T;
}

export const postJson = <T>(url: string, data: unknown, method = "POST") =>
  api<T>(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

const MAX_UPLOAD = 4 * 1024 * 1024;
const MAX_SIDE = 2000;

/** 上限を超える画像は、アップロードできる大きさに縮小する */
async function shrink(blob: Blob): Promise<Blob> {
  if (blob.size <= MAX_UPLOAD) return blob;
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (result) => (result ? resolve(result) : reject(new Error("画像の変換に失敗しました"))),
      "image/jpeg",
      0.9
    )
  );
}

export async function uploadImage(blob: Blob): Promise<string> {
  const body = await shrink(blob);
  const { name } = await api<{ name: string }>("/api/images", {
    method: "POST",
    headers: { "Content-Type": body.type },
    body,
  });
  return name;
}
