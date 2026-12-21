import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

// WebView request headers apply only to the first document. Persist the
// validated session as an HttpOnly session cookie for subsequent navigation.
export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "private, no-store" };
  const { name, attributes } = (await auth.$context).authCookies.sessionToken;
  const token = request.cookies.get(name)?.value;
  const account = request.headers.get("x-teag-workspace");
  const session = token && account ? await auth.api.getSession({ headers: request.headers }) : null;
  if (!token || !session || session.user.id !== account) {
    return new NextResponse(null, { status: 401, headers });
  }
  const path = request.nextUrl.searchParams.get("view") === "link-pages" ? "/link-pages" : "/dashboard";
  const response = new NextResponse(
    `<!doctype html><meta http-equiv="refresh" content="0;url=${path}">`,
    { headers: { ...headers, "Content-Type": "text/html", "Referrer-Policy": "no-referrer" } }
  );
  response.cookies.set(name, token, {
    httpOnly: true, secure: attributes.secure, sameSite: "lax", path: "/",
  });
  return response;
}
