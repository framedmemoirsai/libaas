// Works in both the Edge middleware and Node route handlers (Web Crypto only).
export const AUTH_COOKIE = "cs_auth";

export async function passcodeToken(passcode: string): Promise<string> {
  const bytes = new TextEncoder().encode(`closet-stylist:v1:${passcode}`);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function authEnabled() {
  return Boolean(process.env.APP_PASSCODE);
}

export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
