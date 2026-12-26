import "server-only";
import Anthropic from "@anthropic-ai/sdk";

export const MODELS = {
  /** Tagging photos, parsing a pasted closet list. Cheap and fast. */
  fast: process.env.CLAUDE_FAST_MODEL || "claude-haiku-5-5",
  /** Outfit picks in the stylist's voice, and mirror checks (vision). */
  rich: process.env.CLAUDE_RICH_MODEL || "claude-sonnet-5-5",
};

let client: Anthropic | null = null;
export function anthropic() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new ApiError(503, "ANTHROPIC_API_KEY is not set on the server.");
  }
  client ??= new Anthropic();
  return client;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export type ImageInput = { media_type: "image/jpeg" | "image/png" | "image/webp"; data: string };

/** Parse "data:image/webp;base64,...." from the client into a Claude image block. */
export function parseDataUrl(dataUrl: unknown, maxBytes = 3_500_000): ImageInput {
  if (typeof dataUrl !== "string") throw new ApiError(400, "Missing image");
  const m = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) throw new ApiError(400, "Image must be a JPEG, PNG or WebP data URL");
  if ((m[2].length * 3) / 4 > maxBytes) throw new ApiError(413, "Image is too large; compress it to under 3.5 MB");
  return { media_type: m[1] as ImageInput["media_type"], data: m[2] };
}

interface ToolCall {
  model: string;
  system: Anthropic.TextBlockParam[];
  messages: Anthropic.MessageParam[];
  tool: { name: string; description: string; input_schema: Record<string, unknown> };
  maxTokens?: number;
}

/** Force Claude to answer through exactly one tool, and return that tool's input. */
export async function callTool<T>({ model, system, messages, tool, maxTokens = 1200 }: ToolCall): Promise<T> {
  const res = await anthropic().messages.create({
    model,
    max_tokens: maxTokens,
    system,
    messages,
    tools: [{ ...tool, input_schema: tool.input_schema as Anthropic.Tool.InputSchema }],
    tool_choice: { type: "tool", name: tool.name },
  });
  const block = res.content.find((b) => b.type === "tool_use");
  if (!block || block.type !== "tool_use") {
    throw new ApiError(502, "The stylist didn't return a structured answer. Try again.");
  }
  return block.input as T;
}

export function errorResponse(err: unknown) {
  if (err instanceof ApiError) return Response.json({ error: err.message }, { status: err.status });
  if (err instanceof Anthropic.APIError) {
    console.error("Claude API error", err.status, err.message);
    const status = err.status === 429 ? 429 : 502;
    return Response.json({ error: status === 429 ? "Stylist is busy, try again in a moment." : "Stylist is unavailable right now." }, { status });
  }
  console.error(err);
  return Response.json({ error: "Something went wrong." }, { status: 500 });
}
