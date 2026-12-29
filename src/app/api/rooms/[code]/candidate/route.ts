import { candidateView, guarded, markSeen, openRoom } from "@/server/rooms";

export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return guarded(async () => {
    const room = await openRoom(req, code, "candidate");
    if (room instanceof Response) return room;
    await markSeen(code, room);
    return Response.json(candidateView(room));
  });
}
