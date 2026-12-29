import "server-only";
import type { Interactions } from "@google/genai";
import { jsonError } from "@/lib/gemini";
import { MAX_FILE_BYTES } from "@/lib/types";

/** Turns the uploaded CV (masked text, or a file sent with consent) into Gemini input. */
export async function readCv(form: FormData | null): Promise<Interactions.Content[] | Response> {
  const text = form?.get("text");
  const file = form?.get("file");
  const input: Interactions.Content[] = [];
  if (typeof text === "string" && text.trim()) {
    input.push({ type: "text", text: `<document>\n${text.slice(0, 30_000)}\n</document>` });
  } else if (file instanceof File) {
    if (file.size > MAX_FILE_BYTES) return jsonError(413, "This file is too big. The maximum is 3 MB.");
    const data = Buffer.from(await file.arrayBuffer()).toString("base64");
    if (file.type === "application/pdf") {
      input.push({ type: "document", data, mime_type: "application/pdf" });
    } else if (file.type === "image/png" || file.type === "image/jpeg") {
      input.push({ type: "image", data, mime_type: file.type });
    } else {
      return jsonError(400, "Please choose a PDF, PNG or JPG file.");
    }
  } else {
    return jsonError(400, "Please choose a CV first.");
  }
  return input;
}
