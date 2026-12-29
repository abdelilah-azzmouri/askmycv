import { jsonError } from "@/lib/gemini";
import { askQuestion, finishRoom, guarded, hostView, openRoom, roomError, shareResult } from "@/server/rooms";

type Context = { params: Promise<{ code: string }> };

export async function GET(req: Request, { params }: Context) {
  const { code } = await params;
  return guarded(async () => {
    const room = await openRoom(req, code, "host");
    return room instanceof Response ? room : Response.json(hostView(code, room));
  });
}

export async function POST(req: Request, { params }: Context) {
  const { code } = await params;
  return guarded(async () => {
    const room = await openRoom(req, code, "host");
    if (room instanceof Response) return room;

    const body = await req.json().catch(() => null);
    let status: string;
    if (body?.action === "ask") {
      if (!hostView(code, room).questions.some((q) => q.id === body.id)) return jsonError(400, "Unknown question.");
      status = await askQuestion(code, body.id);
    } else if (body?.action === "finish") status = await finishRoom(code);
    else if (body?.action === "share") status = await shareResult(code);
    else return jsonError(400, "Unknown action.");
    if (status !== "ok") return roomError(status);

    const updated = await openRoom(req, code, "host");
    return updated instanceof Response ? updated : Response.json(hostView(code, updated));
  });
}
