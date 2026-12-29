"use client";

import { useEffect, useRef, useState } from "react";
import { Card, ErrorBox, PrimaryButton, Spinner } from "./ui";
import { useRecorder } from "./useRecorder";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

type Props = {
  maxSeconds: number;
  warnAt?: number;
  sendingLabel: string;
  /** Returns null for a silent recording. */
  convert: (recording: Blob) => Promise<Blob | null>;
  send: (audio: Blob) => Promise<void>;
  onBusy?: (busy: boolean) => void;
};

/** Record button, timer and sending. A failed recording is kept, so that "Retry" can send it again. */
export function RecordPanel({ maxSeconds, warnAt, sendingLabel, convert, send, onBusy }: Props) {
  const [audio, setAudio] = useState<Blob | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const mounted = useRef(true);
  const recorder = useRecorder(maxSeconds, finish);
  const { status, seconds } = recorder;
  const recording = status === "recording";
  const busy = sending || status !== "idle";

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    onBusy?.(busy);
    return () => onBusy?.(false);
  }, [busy, onBusy]);

  async function finish(blob: Blob) {
    setSending(true);
    try {
      const converted = await convert(blob);
      if (!mounted.current) return;
      if (converted) {
        setAudio(converted);
        await deliver(converted);
      } else {
        setError("We could not hear anything. Check your microphone and record again.");
      }
    } catch {
      setError("We could not read this recording. Please record again.");
    } finally {
      setSending(false);
    }
  }

  async function deliver(blob: Blob) {
    setError("");
    setSending(true);
    try {
      await send(blob);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  }

  function press() {
    if (recording) return recorder.stop();
    setError("");
    setAudio(null);
    void recorder.start();
  }

  if (sending) return <Card><Spinner label={sendingLabel} /></Card>;

  const message = recorder.error || error;
  const warn = recording && warnAt !== undefined && seconds >= warnAt;
  return (
    <Card className="space-y-5 text-center">
      {message && <ErrorBox>{message}</ErrorBox>}
      {error && audio && status === "idle" && <PrimaryButton onClick={() => deliver(audio)}>Retry</PrimaryButton>}
      <button
        type="button"
        disabled={status === "starting"}
        onClick={press}
        className={`mx-auto flex h-36 w-36 flex-col items-center justify-center gap-2 rounded-full text-lg font-bold text-white ring-8 disabled:opacity-50 ${
          recording ? "bg-red-600 ring-red-100" : "bg-accent ring-accent/15 hover:bg-accent/90"
        }`}
      >
        <span aria-hidden className={`h-7 w-7 bg-white ${recording ? "rounded-md" : "rounded-full"}`} />
        {recording ? "Stop" : audio ? "Record again" : "Record"}
      </button>
      <p className={`text-2xl font-semibold tabular-nums ${warn ? "text-red-700" : "text-navy"}`}>
        {clock(seconds)} <span className="text-base font-normal text-gray-500">/ {clock(maxSeconds)}</span>
      </p>
      <p role={warn ? "alert" : undefined} className={warn ? "font-semibold text-red-700" : "text-gray-600"}>
        {warn
          ? `Finish your answer: less than ${maxSeconds - warnAt} seconds left.`
          : recording
            ? "Speak in English."
            : "Press the button and answer in English."}
      </p>
    </Card>
  );
}
