import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, passcodeToken, safeEqual } from "@/lib/auth";

const PUBLIC = ["/login", "/api/login", "/manifest.webmanifest", "/sw.js", "/icons/", "/favicon.ico"];

export async function middleware(req: NextRequest) {
  const passcode = process.env.APP_PASSCODE;
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(p))) return NextResponse.next();

  if (!passcode) {
    // a deployed copy with no lock would let anyone into the wardrobe and spend the API keys
    if (process.env.VERCEL) return new NextResponse("Libaas is locked. Add APP_PASSCODE in this project's environment variables on Vercel, then redeploy.", { status: 503 });
    return NextResponse.next(); // lock is off (local dev)
  }

  const cookie = req.cookies.get(AUTH_COOKIE)?.value ?? "";
  if (cookie && safeEqual(cookie, await passcodeToken(passcode))) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Locked" }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
