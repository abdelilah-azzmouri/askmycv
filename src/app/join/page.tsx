import { CandidateRoom } from "@/components/CandidateRoom";
import { Page } from "@/components/ui";
import { roomCodeFrom } from "@/lib/room-code";

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ room?: string | string[] }> }) {
  const { room } = await searchParams;
  return (
    <Page>
      <CandidateRoom linkCode={typeof room === "string" ? roomCodeFrom(room) : ""} />
    </Page>
  );
}
