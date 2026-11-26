"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSession, type SessionRequest } from "@/lib/quiz";
import { deleteWorkbook, renameWorkbook } from "@/lib/repo";

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "");

export async function startSession(formData: FormData) {
  const mode = text(formData, "mode");
  const workbookId = text(formData, "workbook_id");

  let request: SessionRequest;
  if (mode === "category") {
    const category = formData.get("category");
    request = { mode, workbookId, category: category === null ? null : String(category) };
  } else if (mode === "whole") {
    const order = text(formData, "order") === "original" ? "original" : "shuffle";
    request = { mode, workbookId, order };
  } else {
    request = { mode: "wrong", workbookId: workbookId || null };
  }

  const sessionId = await createSession(request);
  if (!sessionId) redirect(workbookId ? `/workbooks/${workbookId}?notice=empty` : "/?notice=empty");
  redirect(`/session/${sessionId}`);
}

export async function renameWorkbookAction(formData: FormData) {
  const id = text(formData, "workbook_id");
  const title = text(formData, "title").trim().slice(0, 200);
  if (title) await renameWorkbook(id, title);
  revalidatePath(`/workbooks/${id}`);
}

export async function deleteWorkbookAction(formData: FormData) {
  await deleteWorkbook(text(formData, "workbook_id"));
  redirect("/");
}
