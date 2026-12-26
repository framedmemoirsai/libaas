import { NextResponse } from "next/server";
import { AUTH_COOKIE, passcodeToken, safeEqual } from "@/lib/auth";

export async function POST(req: Request) {
  const passcode = process.env.APP_PASSCODE;
  if (!passcode) return NextResponse.json({ ok: true });

  const body = await req.json().catch(() => ({}));
  const given = typeof body.passcode === "string" ? body.passcode : "";
  const expected = await passcodeToken(passcode);
  const token = await passcodeToken(given);

  if (!safeEqual(token, expected)) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return NextResponse.json({ error: "Wrong passcode" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(AUTH_COOKIE, expected, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 180,
  });
  return res;
}
