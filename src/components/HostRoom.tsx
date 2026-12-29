"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import {
  createRoom, fetchHostView, sendHostAction,
  type CvSource, type HostAction, type RoomAccess,
} from "@/lib/api";
import { loadAccess, saveAccess } from "@/lib/room-storage";
import { MAX_QUESTIONS, MIN_QUESTIONS, type HostView, type Question } from "@/lib/types";
import { FeedbackCard, VERDICTS } from "./FeedbackCard";
import { FinalCard } from "./FinalCard";
import { Card, ErrorBox, PrimaryButton, SecondaryButton, Spinner } from "./ui";
import { UploadStep } from "./UploadStep";
import { useRoom } from "./useRoom";

export function HostRoom() {
  const [access, setAccess] = useState<RoomAccess | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setAccess(loadAccess("host"));
    setReady(true);
  }, []);

  function enter(next: RoomAccess | null) {
    saveAccess("host", next);
    setAccess(next);
    window.scrollTo(0, 0);
  }

  if (!ready) return null;
  return access ? <Dashboard access={access} onNewRoom={() => enter(null)} /> : <CreateForm onCreated={enter} />;
}

function CreateForm({ onCreated }: { onCreated: (access: RoomAccess) => void }) {
  const [classCode, setClassCode] = useState("");
  const [count, setCount] = useState(MIN_QUESTIONS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(cv: CvSource) {
    setLoading(true);
    setError("");
    try {
      onCreated(await createRoom(classCode, cv, count));
    } catch (e) {
      setError((e as Error).message);
      setLoading(false);
    }
  }

  return (
    <UploadStep
      title="Create a room"
      subtitle="You are the interviewer. Upload the candidate's CV."
      submitLabel="Create room"
      classCode={classCode}
      onClassCode={setClassCode}
      loading={loading}
      error={error}
      onSubmit={submit}
    >
      <label className="block">
        <span className="flex justify-between font-medium text-navy">
          Number of questions <span className="text-xl font-bold text-accent">{count}</span>
        </span>
        <input
          type="range"
          min={MIN_QUESTIONS}
          max={MAX_QUESTIONS}
          value={count}
          disabled={loading}
          onChange={(e) => setCount(Number(e.target.value))}
          className="mt-3 h-8 w-full accent-accent"
        />
      </label>
    </UploadStep>
  );
}

const CANDIDATE = {
  none: { label: "Waiting for the candidate", dot: "bg-gray-400" },
  online: { label: "Candidate connected", dot: "bg-green-600" },
  away: { label: "Candidate disconnected", dot: "bg-orange-500" },
};

const isDone = (view: HostView) => view.finished;

function Dashboard({ access, onNewRoom }: { access: RoomAccess; onNewRoom: () => void }) {
  const { view, gone, offline, apply } = useRoom(access, fetchHostView, isDone);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<"finish" | number | null>(null);

  async function act(action: HostAction) {
    setSending(true);
    setError("");
    setConfirm(null);
    try {
      apply(await sendHostAction(access, action));
      setOpenId(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  }

  if (gone) {
    return (
      <Card className="space-y-4">
        <ErrorBox>{gone}</ErrorBox>
        <PrimaryButton onClick={onNewRoom}>Create a new room</PrimaryButton>
      </Card>
    );
  }
  if (!view) return <Card><Spinner label="Opening the room..." /></Card>;
  if (view.finished) {
    return (
      <div className="space-y-4">
        {error && <ErrorBox>{error}</ErrorBox>}
        <FinalCard view={view} sending={sending} onShare={() => act({ action: "share" })} onNewRoom={onNewRoom} />
      </div>
    );
  }

  const answered = Object.keys(view.results).length;
  const active = view.questions.find((q) => q.id === view.activeId);
  const waitingFor = active && !view.results[active.id] ? active : undefined;
  const locked = sending || view.evaluating;

  function choose(q: Question) {
    if (view?.results[q.id]) return setOpenId(openId === q.id ? null : q.id);
    if (q.id === view?.activeId) return;
    if (waitingFor) return setConfirm(q.id);
    void act({ action: "ask", id: q.id });
  }

  const candidate = CANDIDATE[view.candidate];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-medium text-navy" role="status">
          <span className={`h-3 w-3 rounded-full ${candidate.dot}`} /> {candidate.label}
        </p>
        <p className="font-semibold tracking-widest text-navy">{view.code}</p>
      </div>
      {offline && <ErrorBox>No connection. Trying again...</ErrorBox>}
      {view.candidate === "none" && <Invitation code={view.code} />}
      {view.candidate === "away" && (
        <p className="rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-orange-900">
          The candidate&apos;s page is closed or their screen is off. Ask them to open it again on the same device.
        </p>
      )}

      <div>
        <h1 className="text-2xl font-bold text-navy">Questions</h1>
        <p className="mt-1 text-gray-600">
          {view.evaluating
            ? "The answer is being checked. The feedback comes in a few seconds."
            : waitingFor
              ? `The candidate sees question ${waitingFor.id}.`
              : "Tap a question to send it to the candidate."}
        </p>
      </div>
      {error && <ErrorBox>{error}</ErrorBox>}

      {view.questions.map((q) => {
        const result = view.results[q.id];
        const isActive = waitingFor?.id === q.id;
        return (
          <div key={q.id} className="space-y-3">
            <button
              type="button"
              disabled={!result && (locked || isActive)}
              aria-expanded={result ? openId === q.id : undefined}
              onClick={() => choose(q)}
              className={`flex w-full gap-4 rounded-2xl border bg-white p-4 text-left sm:p-5 ${
                isActive ? "border-accent ring-2 ring-accent/20" : "border-gray-200 enabled:hover:border-navy"
              } ${locked && !isActive && !result ? "opacity-60" : ""}`}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-light font-semibold text-navy">
                {q.id}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-navy">{q.question}</span>
                {isActive ? (
                  <span className="mt-2 block text-sm font-semibold text-accent">
                    {view.evaluating ? "Checking the answer..." : "Sent, waiting for the answer"}
                  </span>
                ) : result ? (
                  <span className="mt-2 flex items-center gap-3 text-sm">
                    <span className={`rounded-full px-3 py-1 font-semibold ${VERDICTS[result.verdict].style}`}>
                      {result.score} / 10
                    </span>
                    <span className="text-gray-600">{openId === q.id ? "Hide feedback" : "See feedback"}</span>
                  </span>
                ) : (
                  <span className="mt-2 block text-sm text-gray-600">From the CV: “{q.basedOn}”</span>
                )}
              </span>
            </button>
            {confirm === q.id && waitingFor && (
              <Confirm
                text={`The candidate has not answered question ${waitingFor.id}. Send question ${q.id} now?`}
                yes="Send"
                disabled={locked}
                onYes={() => act({ action: "ask", id: q.id })}
                onNo={() => setConfirm(null)}
              />
            )}
            {result && openId === q.id && (
              <>
                <FeedbackCard evaluation={result} />
                <SecondaryButton disabled={locked || !!waitingFor} onClick={() => act({ action: "ask", id: q.id })}>
                  Ask again (deletes this result)
                </SecondaryButton>
              </>
            )}
          </div>
        );
      })}

      {confirm === "finish" ? (
        <Confirm
          text={`${answered} of ${view.questions.length} questions answered. Finish the interview now?`}
          yes="Finish"
          disabled={locked}
          onYes={() => act({ action: "finish" })}
          onNo={() => setConfirm(null)}
        />
      ) : (
        <PrimaryButton
          disabled={locked || answered === 0}
          onClick={() => (answered < view.questions.length ? setConfirm("finish") : act({ action: "finish" }))}
        >
          Finish
        </PrimaryButton>
      )}
      {answered === 0 && (
        <button type="button" onClick={onNewRoom} className="block w-full py-2 text-center text-sm font-medium text-gray-600 underline">
          Leave and create another room
        </button>
      )}
    </div>
  );
}

type ConfirmProps = { text: string; yes: string; disabled: boolean; onYes: () => void; onNo: () => void };

function Confirm({ text, yes, disabled, onYes, onNo }: ConfirmProps) {
  return (
    <div className="space-y-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
      <p className="text-amber-950">{text}</p>
      <div className="flex gap-3">
        <SecondaryButton onClick={onNo}>Cancel</SecondaryButton>
        <PrimaryButton className="py-3" disabled={disabled} onClick={onYes}>{yes}</PrimaryButton>
      </div>
    </div>
  );
}

function Invitation({ code }: { code: string }) {
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/join?room=${code}`;

  useEffect(() => {
    QRCode.toDataURL(link, { width: 480, margin: 2 }).then(setQr, () => setQr(""));
  }, [link]);

  return (
    <Card className="space-y-4 text-center">
      <p className="text-gray-600">The candidate scans this QR code with the phone camera</p>
      {qr && <img src={qr} alt={`QR code to join room ${code}`} className="mx-auto w-56" />}
      <p className="text-gray-600">or types this code in “Join a room”</p>
      <p className="text-4xl font-bold tracking-[0.2em] text-navy">{code}</p>
      <SecondaryButton
        onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true), () => setCopied(false))}
      >
        {copied ? "Link copied" : "Copy the link"}
      </SecondaryButton>
      <p className="break-all text-sm text-gray-500">{link}</p>
    </Card>
  );
}
