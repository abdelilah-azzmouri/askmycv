import { geminiError, jsonError } from "@/lib/gemini";
import { MAX_FILE_BYTES, type Question } from "@/lib/types";
import { evaluateSpeech, NOT_HEARD } from "@/server/evaluation";
import { endAnswer, guarded, openRoom, roomError, startAnswer } from "@/server/rooms";

export const maxDuration = 90; // a 3-minute recording takes longer to evaluate
const GEMINI_LIMIT_MS = 75_000;

/** The candidate sends one answer. The reply never contains the evaluation. */
export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return guarded(async () => {
    const room = await openRoom(req, code, "candidate");
    if (room instanceof Response) return room;

    const form = await req.formData().catch(() => null);
    const audio = form?.get("audio");
    const question = (JSON.parse(room.questions) as Question[]).find((q) => q.id === Number(form?.get("id")));
    if (!(audio instanceof File) || !question) return jsonError(400, "Please record an answer first.");
    if (audio.size > MAX_FILE_BYTES) return jsonError(413, "This recording is too long.");

    const { status, startedAt } = await startAnswer(code, question.id);
    if (status === "done") return Response.json({ ok: true });
    if (status !== "ok") return roomError(status);

    try {
      const result = await evaluateSpeech(
        audio,
        "audio/mp3",
        { ...question, expectedPoints: JSON.stringify(question.expectedPoints), candidateSummary: room.summary },
        GEMINI_LIMIT_MS,
      );
      await endAnswer(code, question.id, startedAt, result);
      return result ? Response.json({ ok: true }) : jsonError(422, NOT_HEARD);
    } catch (e) {
      await endAnswer(code, question.id, startedAt, null);
      return geminiError(e);
    }
  });
}
