import { NextResponse, type NextRequest } from "next/server";
import { searchEnabled } from "./lib/publication";
import { privateRoutes } from "./lib/seo";
export function proxy(req: NextRequest) {
  const res = NextResponse.next();
  const k = req.nextUrl.pathname.slice(1);
  if (
    !searchEnabled() ||
    privateRoutes.has(k) ||
    k.startsWith("api/") ||
    k.startsWith("feeds/")
  )
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  if (privateRoutes.has(k))
    res.headers.set("Cache-Control", "private, no-store");
  return res;
}
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
