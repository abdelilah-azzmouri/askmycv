import { checkClassCode, geminiError, jsonError } from "@/lib/gemini";
import { MAX_FILE_BYTES } from "@/lib/types";
import { evaluateSpeech, NOT_HEARD } from "@/server/evaluation";

export const maxDuration = 60;

export async function POST(req: Request) {
  const denied = checkClassCode(req);
  if (denied) return denied;

  const form = await req.formData().catch(() => null);
  const audio = form?.get("audio");
  const field = (name: string) => String(form?.get(name) ?? "").slice(0, 3000);
  if (!(audio instanceof File) || !field("question")) return jsonError(400, "Please record an answer first.");
  if (audio.size > MAX_FILE_BYTES) return jsonError(413, "This recording is too long.");

  try {
    const result = await evaluateSpeech(audio, "audio/wav", {
      question: field("question"),
      basedOn: field("basedOn"),
      expectedPoints: field("expectedPoints"),
      candidateSummary: field("candidateSummary"),
    });
    return result ? Response.json(result) : jsonError(422, NOT_HEARD);
  } catch (e) {
    return geminiError(e);
  }
}
