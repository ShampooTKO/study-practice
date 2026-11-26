import { timingSafeEqual } from "crypto";

export const ACCESS_COOKIE_NAME = "study_access";

/** タイミング攻撃を避けるため定数時間比較でトークンを検証する */
export function isValidAccessToken(token: string | null | undefined): boolean {
  const expected = Buffer.from(process.env.ACCESS_TOKEN?.trim() ?? "");
  const actual = Buffer.from(token?.trim() ?? "");
  if (expected.length === 0 || actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}
