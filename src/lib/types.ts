export type Question = {
  id: number;
  question: string;
  basedOn: string;
  expectedPoints: string[];
};

export type QuestionSet = { candidateSummary: string; questions: Question[] };

export type Evaluation = {
  transcript: string;
  verdict: "good" | "partial" | "weak";
  score: number;
  strengths: string[];
  missing: string[];
  strengthsFr: string[];
  missingFr: string[];
  languageTips: { said: string; better: string }[];
  modelAnswer: string;
  followUpQuestion: string;
};

export const MAX_FILE_BYTES = 3 * 1024 * 1024;

export type FinalRating = {
  average: number | null;
  answered: number;
  strengths: string[];
  improvements: string[];
};

export type HostView = {
  code: string;
  questions: Question[];
  results: Record<number, Evaluation>;
  activeId: number | null;
  evaluating: boolean;
  candidate: "none" | "online" | "away";
  finished: boolean;
  shared: boolean;
  final: FinalRating | null;
  expiresAt: number;
};

export type CandidateView =
  | { status: "waiting" | "sent" | "finished" }
  | { status: "question"; id: number; question: string }
  | { status: "shared"; score: number | null; advice: string[] };

export const MIN_QUESTIONS = 5;
export const MAX_QUESTIONS = 15;
