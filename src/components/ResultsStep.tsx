import type { Evaluation, Question } from "@/lib/types";
import { VERDICTS } from "./FeedbackCard";
import { Card, PrimaryButton, SecondaryButton } from "./ui";

type Props = {
  questions: Question[];
  evaluations: Record<number, Evaluation>;
  onBack: () => void;
  onRestart: () => void;
};

export function ResultsStep({ questions, evaluations, onBack, onRestart }: Props) {
  const scores = questions.flatMap((q) => evaluations[q.id]?.score ?? []);
  const average = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
  return (
    <div className="space-y-4">
      <Card className="text-center">
        <h1 className="text-2xl font-bold text-navy">Your results</h1>
        <p className="mt-4 text-5xl font-bold text-accent">
          {average.toFixed(1)}<span className="text-xl font-normal text-gray-500"> / 10</span>
        </p>
        <p className="mt-2 text-gray-600">Average score, {scores.length} of {questions.length} questions answered</p>
      </Card>
      <Card>
        <ul className="divide-y divide-gray-200">
          {questions.map((q) => {
            const e = evaluations[q.id];
            return (
              <li key={q.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <span className="font-medium text-navy">{q.id}. {q.question}</span>
                  {e && (
                    <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${VERDICTS[e.verdict].style}`}>
                      {e.score} / 10
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-gray-600">
                  {e ? (e.missing[0] ?? e.strengths[0] ?? VERDICTS[e.verdict].label) : "Not answered"}
                </p>
              </li>
            );
          })}
        </ul>
      </Card>
      <PrimaryButton onClick={onRestart}>Start with another CV</PrimaryButton>
      <SecondaryButton onClick={onBack}>Back to questions</SecondaryButton>
    </div>
  );
}
