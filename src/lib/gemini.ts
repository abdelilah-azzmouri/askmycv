import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { GoogleGenAI, type Interactions } from "@google/genai";

const sha = (s: string) => createHash("sha256").update(s).digest();

export function jsonError(status: number, error: string) {
  return Response.json({ error }, { status });
}

/** Returns a 401 response when the class code is wrong, otherwise null. */
export function checkClassCode(req: Request): Response | null {
  const expected = process.env.CLASS_CODE?.trim();
  let given = "";
  try {
    given = decodeURIComponent(req.headers.get("x-class-code") ?? "").trim();
  } catch {
    // malformed header: treated as a wrong code
  }
  if (!expected || !timingSafeEqual(sha(given), sha(expected))) {
    return jsonError(401, "Wrong class code. Ask your teacher for the code.");
  }
  return null;
}

/** One Gemini call that returns JSON. No automatic retry, nothing stored by the API. */
export async function askGemini<T>(
  system: string,
  input: Interactions.Content[],
  schema: Record<string, unknown>,
): Promise<T> {
  const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const interaction = await client.interactions.create(
    {
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      system_instruction: system,
      input,
      response_format: { type: "text", mime_type: "application/json", schema },
      generation_config: { thinking_level: "low" },
      store: false,
    },
    { maxRetries: 0, timeout: 50_000 },
  );
  return JSON.parse(interaction.output_text ?? "") as T;
}

/** Turns any Gemini failure into a short message. Logs only the status, never the content. */
export function geminiError(e: unknown) {
  const status = (e as { status?: number })?.status;
  console.error("Gemini call failed", { status, name: (e as Error)?.name });
  if (status === 429) return jsonError(429, "Too many requests, wait one minute.");
  if (status === 503) return jsonError(503, "The AI is busy right now. Please try again in a moment.");
  return jsonError(502, "The AI did not answer correctly. Please try again.");
}
