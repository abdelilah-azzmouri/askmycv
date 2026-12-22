import type { Question } from "@/lib/types";
import { Card, ErrorBox, PrimaryButton, SecondaryButton, Spinner } from "./ui";

type Props = {
  questions: Question[];
  answeredIds: number[];
  loading: boolean;
  error: string;
  onNewQuestions: () => void;
  onAnswer: (index: number) => void;
};

export function QuestionsStep({ questions, answeredIds, loading, error, onNewQuestions, onAnswer }: Props) {
  const next = Math.max(0, questions.findIndex((q) => !answeredIds.includes(q.id)));
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-navy">Your 5 questions</h1>
        <p className="mt-1 text-gray-600">From easy to hard. Tap a question to answer it.</p>
      </div>
      {questions.map((q, i) => (
        <button
          key={q.id}
          type="button"
          disabled={loading}
          onClick={() => onAnswer(i)}
          className="flex w-full gap-4 rounded-2xl border border-gray-200 bg-white p-5 text-left hover:border-navy disabled:opacity-50"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-light font-semibold text-navy">
            {answeredIds.includes(q.id) ? "✓" : q.id}
          </span>
          <span className="min-w-0">
            <span className="block font-semibold text-navy">{q.question}</span>
            <span className="mt-2 block border-l-2 border-accent pl-3 text-sm text-gray-600">
              From the CV: “{q.basedOn}”
            </span>
          </span>
        </button>
      ))}
      {error && <ErrorBox>{error}</ErrorBox>}
      {loading ? (
        <Card><Spinner label="Writing new questions..." /></Card>
      ) : (
        <div className="space-y-3">
          <PrimaryButton onClick={() => onAnswer(next)}>Answer question {next + 1}</PrimaryButton>
          <SecondaryButton onClick={onNewQuestions}>New questions</SecondaryButton>
        </div>
      )}
    </div>
  );
}
