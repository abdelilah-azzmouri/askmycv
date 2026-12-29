import type { CandidateView, Evaluation, HostView, Question, QuestionSet } from "./types";

export class RequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function request<T>(url: string, init: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store", ...init });
  } catch {
    throw new RequestError("No connection. Check your internet and try again.", 0);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) {
    throw new RequestError(body?.error ?? "Something went wrong. Please try again.", res.status);
  }
  return body as T;
}

function post<T>(url: string, classCode: string, form: FormData) {
  return request<T>(url, {
    method: "POST",
    headers: { "x-class-code": encodeURIComponent(classCode) },
    body: form,
  });
}

export type CvSource = { text: string } | { file: File };

export function fetchQuestions(classCode: string, cv: CvSource, previous: Question[] = []) {
  const form = new FormData();
  if ("text" in cv) form.set("text", cv.text);
  else form.set("file", cv.file);
  if (previous.length) form.set("previous", previous.map((q) => `- ${q.question}`).join("\n"));
  return post<QuestionSet>("/api/questions", classCode, form);
}

export function evaluateAnswer(classCode: string, audio: Blob, question: Question, candidateSummary: string) {
  const form = new FormData();
  form.set("audio", audio, "answer.wav");
  form.set("question", question.question);
  form.set("basedOn", question.basedOn);
  form.set("expectedPoints", JSON.stringify(question.expectedPoints));
  form.set("candidateSummary", candidateSummary);
  return post<Evaluation>("/api/evaluate", classCode, form);
}

/** Access to one room: the token belongs to the host or to the candidate. */
export type RoomAccess = { code: string; token: string };

const roomUrl = (code: string, route: string) => `/api/rooms/${encodeURIComponent(code)}/${route}`;
const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

export async function createRoom(classCode: string, cv: CvSource, count: number): Promise<RoomAccess> {
  const form = new FormData();
  if ("text" in cv) form.set("text", cv.text);
  else form.set("file", cv.file);
  form.set("count", String(count));
  const room = await post<{ code: string; hostToken: string }>("/api/rooms", classCode, form);
  return { code: room.code, token: room.hostToken };
}

export async function joinRoom(code: string): Promise<RoomAccess> {
  const { token } = await request<{ token: string }>(roomUrl(code, "join"), { method: "POST" });
  return { code, token };
}

export const fetchHostView = ({ code, token }: RoomAccess) =>
  request<HostView>(roomUrl(code, "host"), { headers: bearer(token) });

export type HostAction = { action: "ask"; id: number } | { action: "finish" | "share" };

export const sendHostAction = ({ code, token }: RoomAccess, action: HostAction) =>
  request<HostView>(roomUrl(code, "host"), {
    method: "POST",
    headers: { ...bearer(token), "content-type": "application/json" },
    body: JSON.stringify(action),
  });

export const fetchCandidateView = ({ code, token }: RoomAccess) =>
  request<CandidateView>(roomUrl(code, "candidate"), { headers: bearer(token) });

export function sendAnswer({ code, token }: RoomAccess, questionId: number, audio: Blob) {
  const form = new FormData();
  form.set("audio", audio, "answer.mp3");
  form.set("id", String(questionId));
  return request<{ ok: true }>(roomUrl(code, "answer"), { method: "POST", headers: bearer(token), body: form });
}
