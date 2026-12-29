import Link from "next/link";
import { Card, Page } from "@/components/ui";

const secondary =
  "block w-full rounded-xl border border-gray-300 bg-white px-6 py-3 text-center font-medium text-navy hover:bg-navy-light";

export default function Home() {
  return (
    <Page>
      <Card className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy">Practise a job interview</h1>
          <p className="mt-1 text-gray-600">One interviewer, one candidate, two devices.</p>
        </div>
        <div className="space-y-3">
          <Link
            href="/join"
            className="block w-full rounded-xl bg-navy px-6 py-4 text-center text-lg font-semibold text-white hover:bg-navy/90"
          >
            Join a room
          </Link>
          <Link href="/host" className={secondary}>Create a room</Link>
        </div>
        <div className="border-t border-gray-200 pt-6">
          <p className="mb-3 text-gray-600">Only one device? Practise alone with 5 questions.</p>
          <Link href="/solo" className={secondary}>Solo mode</Link>
        </div>
      </Card>
    </Page>
  );
}
