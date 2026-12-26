import "server-only";
// The stylists' voice through Groq (OpenAI-style chat with one forced tool). Plain fetch, no SDK.
import { ApiError } from "./claude";

// the second model has its own rate limit, so it covers for the first when that one is busy
const MODELS = [process.env.GROQ_MODEL || "openai/gpt-oss-120b", "openai/gpt-oss-20b"];

interface GroqCall {
  system: string;
  messages: { role: "user" | "assistant"; content: string }[];
  tool: { name: string; description: string; input_schema: Record<string, unknown> };
}

/** The tool's arguments, or null when the model botched them and is worth asking again. */
export async function callGroq({ system, messages, tool }: GroqCall): Promise<unknown> {
  let status = 502;
  for (const model of MODELS) {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.GROQ_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: system }, ...messages],
        tools: [{ type: "function", function: { name: tool.name, description: tool.description, parameters: tool.input_schema } }],
        tool_choice: { type: "function", function: { name: tool.name } },
        max_completion_tokens: 2000,
        temperature: 0.7,
        ...(model.includes("gpt-oss") ? { reasoning_effort: "low" } : {}),
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (res.ok) {
      const args = (await res.json()).choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
      try {
        return JSON.parse(args);
      } catch {
        return null;
      }
    }
    const why = (await res.text()).slice(0, 300);
    console.warn("Groq refused", model, res.status, why);
    if (res.status === 400 && why.includes("tool_use_failed")) return null;
    status = res.status;
    if (status !== 429 && status < 500) break; // a bad key or request won't get better on another model
  }
  throw new ApiError(status === 429 ? 429 : 502, "The stylist is unavailable right now.");
}
