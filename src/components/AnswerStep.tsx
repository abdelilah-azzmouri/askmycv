"use client";

import { useEffect, useRef, useState } from "react";
import { evaluateAnswer } from "@/lib/api";
import { toWav } from "@/lib/audio";
import type { Evaluation, Question } from "@/lib/types";
import { FeedbackCard } from "./FeedbackCard";
import { Card, ErrorBox, PrimaryButton, SecondaryButton, Spinner } from "./ui";

const MAX_SECONDS = 60;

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
  const [status, setStatus] = useState<"idle" | "starting" | "recording" | "sending">("idle");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [wav, setWav] = useState<Blob | null>(null); // kept so that "Retry" can send it again
  const recorder = useRef<MediaRecorder | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (recorder.current?.state === "recording") recorder.current.stop();
    };
  }, []);

  useEffect(() => {
    if (status !== "recording") return;
    const started = Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - started) / 1000);
      setSeconds(Math.min(elapsed, MAX_SECONDS));
      if (elapsed >= MAX_SECONDS && recorder.current?.state === "recording") recorder.current.stop();
    }, 200);
    return () => clearInterval(timer);
  }, [status]);

  async function record() {
    setError("");
    setWav(null);
    setSeconds(0);
    setStatus("starting");
    let stream: MediaStream;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      const name = (e as Error).name;
      setStatus("idle");
      setError(
        name === "NotAllowedError"
          ? "The microphone is blocked. Allow the microphone for this site in your browser settings, then try again."
          : name === "NotFoundError"
            ? "No microphone found. Connect one and try again."
            : "The microphone does not work here. Close other apps that use it, or try Chrome or Safari.",
      );
      return;
    }
    const release = () => stream.getTracks().forEach((t) => t.stop());
    if (!mounted.current) return release();

    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = () => {
      release();
      if (mounted.current) void finish(new Blob(chunks, { type: rec.mimeType }));
    };
    recorder.current = rec;
    rec.start();
    setStatus("recording");
  }

  async function finish(recording: Blob) {
    setStatus("sending");
    try {
      const { wav, silent } = await toWav(recording);
      if (silent) {
        setError("We could not hear anything. Check your microphone and record again.");
        setStatus("idle");
        return;
      }
      setWav(wav);
      await send(wav);
    } catch {
      setError("We could not read this recording. Please record again.");
      setStatus("idle");
    }
  }

  async function send(audio: Blob) {
    setError("");
    setStatus("sending");
    try {
      const result = await evaluateAnswer(classCode, audio, question, candidateSummary);
      if (mounted.current) onEvaluation(result);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setStatus("idle");
    }
  }

  const recording = status === "recording";
  const busy = status === "sending" || status === "starting";

  return (
    <div className="space-y-4">
      <button type="button" disabled={recording || busy} onClick={onBack} className="py-1 font-medium text-navy disabled:opacity-40">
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
          <SecondaryButton onClick={() => { onEvaluation(undefined); setWav(null); setSeconds(0); }}>
            Record again
          </SecondaryButton>
        </>
      ) : (
        <Card className="space-y-5 text-center">
          {error && <ErrorBox>{error}</ErrorBox>}
          {error && wav && status === "idle" && <PrimaryButton onClick={() => send(wav)}>Retry</PrimaryButton>}
          {status === "sending" ? (
            <Spinner label="Listening to your answer..." />
          ) : (
            <>
              <button
                type="button"
                disabled={status === "starting"}
                onClick={() => (recording ? recorder.current?.stop() : record())}
                className={`mx-auto flex h-36 w-36 flex-col items-center justify-center gap-2 rounded-full text-lg font-bold text-white ring-8 disabled:opacity-50 ${
                  recording ? "bg-red-600 ring-red-100" : "bg-accent ring-accent/15 hover:bg-accent/90"
                }`}
              >
                <span aria-hidden className={`h-7 w-7 bg-white ${recording ? "rounded-md" : "rounded-full"}`} />
                {recording ? "Stop" : wav ? "Record again" : "Record"}
              </button>
              <p className="text-2xl font-semibold tabular-nums text-navy">
                {seconds === 60 ? "1:00" : `0:${String(seconds).padStart(2, "0")}`} <span className="text-base font-normal text-gray-500">/ 1:00</span>
              </p>
              <p className="text-gray-600">{recording ? "Speak in English." : "Press the button and answer in English."}</p>
            </>
          )}
        </Card>
      )}
    </div>
  );
}
