import { guarded, joinRoom, roomError } from "@/server/rooms";

export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const address = req.headers.get("x-real-ip") ?? "local";
  return guarded(async () => {
    const { status, token } = await joinRoom(code.toUpperCase(), address);
    return status === "ok" ? Response.json({ token }) : roomError(status);
  });
}
