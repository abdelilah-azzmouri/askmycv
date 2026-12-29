"use client";

import { useState } from "react";
import { evaluateAnswer } from "@/lib/api";
import { toWav } from "@/lib/audio";
import type { Evaluation, Question } from "@/lib/types";
import { FeedbackCard } from "./FeedbackCard";
import { RecordPanel } from "./RecordPanel";
import { Card, PrimaryButton, SecondaryButton } from "./ui";

type Props = {
  classCode: string;
  question: Question;
  total: number;
  candidateSummary: string;
  evaluation: Evaluation | undefined;
  onEvaluation: (evaluation: Evaluation | undefined) => void;
  onNext: () => void;
  onBack: () => void;
};

/** Mount with key={question.id}: each question starts with a fresh recorder. */
export function AnswerStep(props: Props) {
  const { classCode, question, total, candidateSummary, evaluation, onEvaluation, onNext, onBack } = props;
  const [busy, setBusy] = useState(false);

  return (
    <div className="space-y-4">
      <button type="button" disabled={busy} onClick={onBack} className="py-1 font-medium text-navy disabled:opacity-40">
        ← All questions
      </button>
      <Card>
        <p className="text-sm font-medium text-accent">Question {question.id} of {total}</p>
        <h1 className="mt-1 text-xl font-bold text-navy">{question.question}</h1>
        <p className="mt-3 border-l-2 border-accent pl-3 text-sm text-gray-600">From the CV: “{question.basedOn}”</p>
      </Card>

      {evaluation ? (
        <>
          <FeedbackCard evaluation={evaluation} />
          <PrimaryButton onClick={onNext}>{question.id === total ? "See results" : "Next question"}</PrimaryButton>
          <SecondaryButton onClick={() => onEvaluation(undefined)}>Record again</SecondaryButton>
        </>
      ) : (
        <RecordPanel
          maxSeconds={60}
          sendingLabel="Listening to your answer..."
          convert={toWav}
          send={async (audio) => onEvaluation(await evaluateAnswer(classCode, audio, question, candidateSummary))}
          onBusy={setBusy}
        />
      )}
    </div>
  );
}
