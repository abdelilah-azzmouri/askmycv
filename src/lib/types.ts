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
