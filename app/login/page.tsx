"use client";
import { useState } from "react";

export default function LoginPage() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return setError("Enter the passcode to come in.");
    setBusy(true);
    setError("");
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ passcode: code }),
    });
    setBusy(false);
    if (res.ok) window.location.href = "/";
    else setError("That passcode didn't match. Try again.");
  }

  return (
    <main className="pt-safe pb-safe relative mx-auto flex h-dvh max-w-[520px] flex-col justify-between px-6 pb-10 pt-6 text-ink">
      <p className="text-[17px] font-medium text-ink-soft">Outfit assistant</p>
      <div>
        <h1 className="voice text-[50px] leading-[0.98]">
          Step into
          <br />
          your fitting
          <br />
          room.
        </h1>
        <p className="mt-4 max-w-[30ch] text-[15px] text-ink-soft">A stylist who dresses you from your own wardrobe, and tells you why it works.</p>
        <form onSubmit={submit} className="mt-10 flex flex-col gap-3">
          <label htmlFor="passcode" className="text-[14px] text-ink-soft">
            Passcode
          </label>
          <input
            id="passcode"
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError("");
            }}
            className="h-14 rounded-full border border-line bg-snow px-6 text-center text-[20px] tracking-[.4em] text-ink outline-none focus:border-ink"
          />
          {error && <p className="text-[14px] font-semibold text-danger">{error}</p>}
          <button disabled={busy} className="h-14 rounded-full bg-ink text-[16px] font-semibold text-white disabled:opacity-50">
            {busy ? "Opening" : "Come in"}
          </button>
        </form>
      </div>
      <p className="text-[12px] text-ink-soft">Your clothes, your photos, one passcode. Nothing here is shared.</p>
    </main>
  );
}
