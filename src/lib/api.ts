import type { Evaluation, Question, QuestionSet } from "./types";

export class RequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function post<T>(url: string, classCode: string, form: FormData): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "x-class-code": encodeURIComponent(classCode) },
      body: form,
    });
  } catch {
    throw new RequestError("No connection. Check your internet and try again.", 0);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) {
    throw new RequestError(body?.error ?? "Something went wrong. Please try again.", res.status);
  }
  return body as T;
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
