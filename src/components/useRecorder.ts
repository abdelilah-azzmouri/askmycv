"use client";

import { useEffect, useRef, useState } from "react";

const MIC_ERRORS: Record<string, string> = {
  NotAllowedError:
    "The microphone is blocked. Allow the microphone for this site in your browser settings, then try again.",
  NotFoundError: "No microphone found. Connect one and try again.",
};

/** Records the microphone, with a timer and an automatic stop. The recording goes to `onRecording`. */
export function useRecorder(maxSeconds: number, onRecording: (recording: Blob) => void) {
  const [status, setStatus] = useState<"idle" | "starting" | "recording">("idle");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const mounted = useRef(true);

  function stop() {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stop();
    };
  }, []);

  useEffect(() => {
    if (status !== "recording") return;
    const started = Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - started) / 1000);
      setSeconds(Math.min(elapsed, maxSeconds));
      if (elapsed >= maxSeconds) stop();
    }, 200);
    // A phone screen that turns off would cut the recording. Not supported everywhere.
    const lock = navigator.wakeLock?.request("screen").catch(() => null);
    return () => {
      clearInterval(timer);
      void lock?.then((l) => l?.release());
    };
  }, [status, maxSeconds]);

  async function start() {
    setError("");
    setSeconds(0);
    setStatus("starting");
    let stream: MediaStream;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      setStatus("idle");
      setError(
        MIC_ERRORS[(e as Error).name] ??
          "The microphone does not work here. Close other apps that use it, or try Chrome or Safari.",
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
      if (!mounted.current) return;
      setStatus("idle");
      onRecording(new Blob(chunks, { type: rec.mimeType }));
    };
    recorder.current = rec;
    rec.start();
    setStatus("recording");
  }

  return { status, seconds, error, start, stop };
}
