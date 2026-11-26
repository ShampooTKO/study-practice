import path from "node:path";
import { createLocalStore } from "./local";
import { createSupabaseStore } from "./supabase";
import type { Store } from "./types";

export function getStore(): Store {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) return createSupabaseStore(url, key);
  if (process.env.NODE_ENV === "production") {
    throw new Error("SUPABASE_URL と SUPABASE_SERVICE_ROLE_KEY を環境変数に設定してください");
  }
  return createLocalStore(path.join(process.cwd(), ".localdata"));
}
