import { useState } from "react";
import type { HostView } from "@/lib/types";
import { FeedbackCard, VERDICTS } from "./FeedbackCard";
import { Card, PrimaryButton, SecondaryButton } from "./ui";

type Props = { view: HostView; sending: boolean; onShare: () => void; onNewRoom: () => void };

export function FinalCard({ view, sending, onShare, onNewRoom }: Props) {
  const [openId, setOpenId] = useState<number | null>(null);
  const final = view.final;
  if (!final) return null;
  const answered = view.questions.filter((q) => view.results[q.id]);
  const skipped = view.questions.filter((q) => !view.results[q.id]);

  return (
    <div className="space-y-4">
      <Card className="text-center">
        <h1 className="text-2xl font-bold text-navy">Final rating</h1>
        <p className="mt-4 text-5xl font-bold text-accent">
          {final.average === null ? "–" : final.average.toFixed(1)}
          <span className="text-xl font-normal text-gray-500"> / 10</span>
        </p>
        <p className="mt-2 text-gray-600">{final.answered} of {view.questions.length} questions answered</p>
      </Card>

      <Card className="space-y-6">
        <Points title="Strengths" items={final.strengths} mark="✓" />
        <Points title="To improve" items={final.improvements} mark="+" />
      </Card>

      <Card>
        <h2 className="font-semibold text-navy">Score per question</h2>
        <ul className="mt-2 divide-y divide-gray-200">
          {answered.map((q) => {
            const result = view.results[q.id];
            return (
              <li key={q.id} className="py-3 last:pb-0">
                <button
                  type="button"
                  aria-expanded={openId === q.id}
                  onClick={() => setOpenId(openId === q.id ? null : q.id)}
                  className="flex w-full items-start justify-between gap-3 text-left"
                >
                  <span className="font-medium text-navy">{q.id}. {q.question}</span>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${VERDICTS[result.verdict].style}`}>
                    {result.score} / 10
                  </span>
                </button>
                {openId === q.id && <div className="mt-3"><FeedbackCard evaluation={result} /></div>}
              </li>
            );
          })}
        </ul>
      </Card>

      {skipped.length > 0 && (
        <Card>
          <h2 className="font-semibold text-navy">Skipped questions (not counted)</h2>
          <ul className="mt-2 space-y-2 text-gray-600">
            {skipped.map((q) => <li key={q.id}>{q.id}. {q.question}</li>)}
          </ul>
        </Card>
      )}

      <PrimaryButton disabled={sending || view.shared} onClick={onShare}>
        {view.shared ? "Result shared" : "Share result with candidate"}
      </PrimaryButton>
      <p className="text-center text-sm text-gray-600">The candidate sees only the final score and the advice.</p>
      <SecondaryButton onClick={onNewRoom}>New room</SecondaryButton>
    </div>
  );
}

function Points({ title, items, mark }: { title: string; items: string[]; mark: string }) {
  return (
    <section>
      <h2 className="font-semibold text-navy">{title}</h2>
      {items.length ? (
        <ul className="mt-2 space-y-2">
          {items.map((item) => (
            <li key={item} className="flex gap-2"><span aria-hidden className="text-accent">{mark}</span>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-gray-600">Nothing to show.</p>
      )}
    </section>
  );
}
