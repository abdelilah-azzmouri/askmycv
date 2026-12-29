"use client";

import { useEffect, useState } from "react";
import { AnswerStep } from "@/components/AnswerStep";
import { QuestionsStep } from "@/components/QuestionsStep";
import { ResultsStep } from "@/components/ResultsStep";
import { Page, ProgressBar } from "@/components/ui";
import { UploadStep } from "@/components/UploadStep";
import { fetchQuestions, type CvSource } from "@/lib/api";
import type { Evaluation, QuestionSet } from "@/lib/types";

type Screen = "upload" | "questions" | "answer" | "results";

export default function Solo() {
  const [screen, setScreen] = useState<Screen>("upload");
  const [classCode, setClassCode] = useState("");
  const [cv, setCv] = useState<CvSource | null>(null);
  const [set, setSet] = useState<QuestionSet | null>(null);
  const [current, setCurrent] = useState(0);
  const [evaluations, setEvaluations] = useState<Record<number, Evaluation>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen, current]);

  async function loadQuestions(source: CvSource) {
    setLoading(true);
    setError("");
    try {
      setSet(await fetchQuestions(classCode, source, set?.questions));
      setCv(source);
      setEvaluations({});
      setScreen("questions");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function saveEvaluation(id: number, evaluation: Evaluation | undefined) {
    setEvaluations(({ [id]: _old, ...others }) => (evaluation ? { ...others, [id]: evaluation } : others));
  }

  function restart() {
    setCv(null);
    setSet(null);
    setEvaluations({});
    setError("");
    setScreen("upload");
  }

  const question = set?.questions[current];

  return (
    <Page>
      <ProgressBar step={screen === "upload" ? 1 : screen === "questions" ? 2 : 3} />

      {screen === "upload" && (
        <UploadStep
          title="Upload a CV"
          subtitle="Get 5 interview questions about it."
          submitLabel="Get questions"
          classCode={classCode}
          onClassCode={setClassCode}
          loading={loading}
          error={error}
          onSubmit={loadQuestions}
        />
      )}

      {screen === "questions" && set && (
        <QuestionsStep
          questions={set.questions}
          answeredIds={Object.keys(evaluations).map(Number)}
          loading={loading}
          error={error}
          onNewQuestions={() => cv && loadQuestions(cv)}
          onAnswer={(index) => {
            setError("");
            setCurrent(index);
            setScreen("answer");
          }}
        />
      )}

      {screen === "answer" && set && question && (
        <AnswerStep
          key={question.id}
          classCode={classCode}
          question={question}
          total={set.questions.length}
          candidateSummary={set.candidateSummary}
          evaluation={evaluations[question.id]}
          onEvaluation={(e) => saveEvaluation(question.id, e)}
          onNext={() => (current + 1 < set.questions.length ? setCurrent(current + 1) : setScreen("results"))}
          onBack={() => setScreen("questions")}
        />
      )}

      {screen === "results" && set && (
        <ResultsStep
          questions={set.questions}
          evaluations={evaluations}
          onBack={() => setScreen("questions")}
          onRestart={restart}
        />
      )}
    </Page>
  );
}
