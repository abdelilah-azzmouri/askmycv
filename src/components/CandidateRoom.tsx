"use client";

import { useEffect, useState } from "react";
import { fetchCandidateView, joinRoom, sendAnswer, type RoomAccess } from "@/lib/api";
import { toMp3 } from "@/lib/audio";
import { roomCodeFrom } from "@/lib/room-code";
import { loadAccess, saveAccess } from "@/lib/room-storage";
import type { CandidateView } from "@/lib/types";
import { QrScanner } from "./QrScanner";
import { RecordPanel } from "./RecordPanel";
import { Card, ErrorBox, PrimaryButton, SecondaryButton, Spinner } from "./ui";
import { useRoom } from "./useRoom";

export function CandidateRoom({ linkCode }: { linkCode: string }) {
  const [access, setAccess] = useState<RoomAccess | null>(null);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    // After a refresh, go back to the same room. A link to another room wins.
    const saved = loadAccess("candidate");
    if (saved && (!linkCode || saved.code === linkCode)) setAccess(saved);
    setReady(true);
  }, [linkCode]);

  function enter(next: RoomAccess | null, message = "") {
    saveAccess("candidate", next);
    setNotice(message);
    setAccess(next);
  }

  if (!ready) return null;
  return access ? (
    <Interview access={access} onLeave={(message) => enter(null, message)} />
  ) : (
    <JoinForm linkCode={linkCode} notice={notice} onJoined={enter} />
  );
}

type JoinProps = { linkCode: string; notice: string; onJoined: (access: RoomAccess) => void };

function JoinForm({ linkCode, notice, onJoined }: JoinProps) {
  const [typed, setTyped] = useState(linkCode);
  const [scanning, setScanning] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState(notice);
  const code = roomCodeFrom(typed);

  async function join() {
    setJoining(true);
    setError("");
    try {
      onJoined(await joinRoom(code));
    } catch (e) {
      setError((e as Error).message);
      setJoining(false);
    }
  }

  return (
    <Card className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy">Join a room</h1>
        <p className="mt-1 text-gray-600">You are the candidate. Answer the interviewer&apos;s questions in English.</p>
      </div>
      {scanning && (
        <QrScanner
          onCode={(found) => {
            setTyped(found);
            setScanning(false);
          }}
        />
      )}
      <label className="block">
        <span className="font-medium text-navy">Room code</span>
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value.toUpperCase())}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={8}
          placeholder="ABC234"
          className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-3 text-center text-2xl font-semibold tracking-[0.3em] outline-none placeholder:text-gray-300 focus:border-navy"
        />
      </label>
      {error && <ErrorBox>{error}</ErrorBox>}
      {joining ? (
        <Spinner label="Joining..." />
      ) : (
        <div className="space-y-3">
          <PrimaryButton disabled={!code} onClick={join}>Join the interview</PrimaryButton>
          <SecondaryButton onClick={() => setScanning(!scanning)}>
            {scanning ? "Close the camera" : "Scan the QR code"}
          </SecondaryButton>
        </div>
      )}
    </Card>
  );
}

// After "finished", the page keeps waiting for the result: the interviewer may share it.
const isDone = (view: CandidateView) => view.status === "shared";

function Interview({ access, onLeave }: { access: RoomAccess; onLeave: (message?: string) => void }) {
  const { view, gone, offline, refresh } = useRoom(access, fetchCandidateView, isDone);

  if (gone) {
    return (
      <Card className="space-y-4">
        <ErrorBox>{gone}</ErrorBox>
        <PrimaryButton onClick={() => onLeave()}>Join another room</PrimaryButton>
      </Card>
    );
  }
  if (!view) return <Card><Spinner label="Opening the room..." /></Card>;

  return (
    <div className="space-y-4">
      <p className="text-sm font-medium text-gray-500">Room {access.code}</p>
      {offline && <ErrorBox>No connection. Trying again...</ErrorBox>}
      {view.status === "question" ? (
        <>
          <Card>
            <p className="text-sm font-medium text-accent">The interviewer asks</p>
            <h1 className="mt-1 text-xl font-bold text-navy">{view.question}</h1>
          </Card>
          <RecordPanel
            key={view.id}
            maxSeconds={180}
            warnAt={150}
            sendingLabel="Sending your answer..."
            convert={toMp3}
            send={async (audio) => {
              await sendAnswer(access, view.id, audio);
              await refresh();
            }}
          />
        </>
      ) : view.status === "shared" ? (
        <Card className="space-y-6">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-navy">Your result</h1>
            <p className="mt-4 text-5xl font-bold text-accent">
              {view.score === null ? "–" : view.score.toFixed(1)}
              <span className="text-xl font-normal text-gray-500"> / 10</span>
            </p>
          </div>
          {view.advice.length > 0 && (
            <section>
              <h2 className="font-semibold text-navy">Advice for next time</h2>
              <ul className="mt-2 space-y-2">
                {view.advice.map((a) => (
                  <li key={a} className="flex gap-2"><span aria-hidden className="text-accent">+</span>{a}</li>
                ))}
              </ul>
            </section>
          )}
          <SecondaryButton onClick={() => onLeave()}>Leave the room</SecondaryButton>
        </Card>
      ) : (
        <Card className="space-y-3 py-10 text-center">
          <h1 className="text-xl font-bold text-navy">
            {view.status === "waiting" ? "You are in the room" : view.status === "sent" ? "Answer sent" : "Interview finished"}
          </h1>
          <p className="text-gray-600">
            {view.status === "waiting"
              ? "Waiting for the first question."
              : view.status === "sent"
                ? "Waiting for the next question."
                : "Thank you! Keep this page open: the interviewer can share your result."}
          </p>
        </Card>
      )}
    </div>
  );
}
