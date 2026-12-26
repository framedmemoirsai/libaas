import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, passcodeToken, safeEqual } from "@/lib/auth";

const PUBLIC = ["/login", "/api/login", "/manifest.webmanifest", "/sw.js", "/icons/", "/favicon.ico"];

export async function middleware(req: NextRequest) {
  const passcode = process.env.APP_PASSCODE;
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(p))) return NextResponse.next();

  if (!passcode) {
    // A deployed copy with a database or API keys needs a lock, or anyone could get in and spend
    // them. The frontend-only copy holds neither, so it stays open.
    const { DATABASE_URL, GROQ_API_KEY, ANTHROPIC_API_KEY, ELEVENLABS_API_KEY } = process.env;
    if (process.env.VERCEL && (DATABASE_URL || GROQ_API_KEY || ANTHROPIC_API_KEY || ELEVENLABS_API_KEY)) return new NextResponse("Libaas is locked. Add APP_PASSCODE in this project's environment variables on Vercel, then redeploy.", { status: 503 });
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
