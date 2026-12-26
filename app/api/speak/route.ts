// Read-aloud in a natural voice through ElevenLabs, when ELEVENLABS_API_KEY is set. Without it
// the screen falls back to the device's own voice. Audio is kept on disk, so hearing the same
// card again costs nothing.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { errorResponse } from "@/lib/claude";

export const dynamic = "force-dynamic";

const MODEL = process.env.ELEVENLABS_MODEL || "eleven_multilingual_v2";
const VOICE = process.env.ELEVENLABS_VOICE_ID || "EXAVITQu4vr4xnSDxMaL"; // "Sarah", one of the built-in voices
const CACHE = path.join(process.cwd(), ".data", "voice");

export async function GET() {
  return Response.json({ ready: !!process.env.ELEVENLABS_API_KEY });
}

const audio = (data: Uint8Array) => new Response(new Uint8Array(data), { headers: { "content-type": "audio/mpeg", "cache-control": "private, max-age=86400" } });

export async function POST(req: Request) {
  try {
    const key = process.env.ELEVENLABS_API_KEY;
    if (!key) return Response.json({ error: "No ElevenLabs key is set" }, { status: 503 });
    const body = await req.json();
    const text = typeof body.text === "string" ? body.text.trim().slice(0, 900) : "";
    if (!text) return Response.json({ error: "Nothing to read" }, { status: 400 });

    const file = path.join(CACHE, `${createHash("sha256").update(`${VOICE}|${MODEL}|${text}`).digest("hex")}.mp3`);
    const kept = await readFile(file).catch(() => null);
    if (kept) return audio(kept);

    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(VOICE)}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": key, "content-type": "application/json" },
      body: JSON.stringify({ text, model_id: MODEL, voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.2 } }),
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) {
      console.warn("ElevenLabs refused", res.status, (await res.text()).slice(0, 300));
      return Response.json({ error: "The voice service refused. Check the key and voice in .env.local." }, { status: 502 });
    }
    const data = Buffer.from(await res.arrayBuffer());
    // a read-only disk (a serverless host) just means no cache
    await mkdir(CACHE, { recursive: true }).then(() => writeFile(file, data)).catch(() => {});
    return audio(data);
  } catch (err) {
    return errorResponse(err);
  }
}
