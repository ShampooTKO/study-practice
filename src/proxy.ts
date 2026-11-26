import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ACCESS_COOKIE_NAME, isValidAccessToken } from "@/lib/access";

// 非公開リンク方式のアクセス制御。ログイン機構は設けない。
export function proxy(request: NextRequest) {
  if (isValidAccessToken(request.cookies.get(ACCESS_COOKIE_NAME)?.value)) {
    return NextResponse.next();
  }

  const queryToken = request.nextUrl.searchParams.get("t");
  if (isValidAccessToken(queryToken)) {
    const url = request.nextUrl.clone();
    url.searchParams.delete("t");
    const response = NextResponse.redirect(url);
    response.cookies.set(ACCESS_COOKIE_NAME, queryToken!.trim(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });
    return response;
  }

  // 本文を付けることで、ホスティング側の404(デプロイ不備)と区別できるようにする
  return new NextResponse("Not Found", { status: 404 });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt).*)"],
};
