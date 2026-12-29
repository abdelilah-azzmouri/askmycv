import "server-only";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { Redis } from "@upstash/redis";
import { buildFinal } from "@/lib/final";
import type { CandidateView, Evaluation, HostView, Question, QuestionSet } from "@/lib/types";

// One Redis hash per room. Every change is one Lua script on separate fields, so two
// updates can never overwrite each other and an expired room is never created again.
const TTL_SECONDS = 2 * 60 * 60;
const PENDING_MS = 95_000; // longer than the evaluate route can run
const AWAY_MS = 20_000;
const WRONG_JOINS = 30; // per network, because a whole class can share one address
const WRONG_JOINS_SECONDS = 10 * 60;
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L

let client: Redis | undefined;
function redis() {
  client ??= new Redis({
    url: process.env.KV_REST_API_URL,
    token: process.env.KV_REST_API_TOKEN,
    automaticDeserialization: false,
  });
  return client;
}

const roomKey = (code: string) => `room:${code}`;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const sameHash = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const run = (script: string, key: string, args: (string | number)[]) =>
  redis().eval(script, [key], args.map(String)) as Promise<string>;

export const isRoomCode = (code: string) => /^[A-Z2-9]{6}$/.test(code);

// ARGV: now, pending limit. True while an answer is being evaluated.
const IS_PENDING = `
local function pending(now, limit)
  local at = redis.call('HGET', KEYS[1], 'pending')
  return at and tonumber(now) - tonumber(at) < tonumber(limit)
end`;

export async function createRoom(set: QuestionSet) {
  const hostToken = randomBytes(24).toString("base64url");
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
    const created = await run(
      `if redis.call('EXISTS', KEYS[1]) == 1 then return 'taken' end
       redis.call('HSET', KEYS[1], 'host', ARGV[1], 'summary', ARGV[2], 'questions', ARGV[3], 'expiresAt', ARGV[4])
       redis.call('EXPIRE', KEYS[1], ARGV[5])
       return 'ok'`,
      roomKey(code),
      [sha(hostToken), set.candidateSummary, JSON.stringify(set.questions), Date.now() + TTL_SECONDS * 1000, TTL_SECONDS],
    );
    if (created === "ok") return { code, hostToken };
  }
  throw new Error("No free room code");
}

type Room = Record<string, string>;

async function readRoom(code: string): Promise<Room | null> {
  const flat = ((await redis().hgetall(roomKey(code))) ?? []) as unknown as string[];
  if (!flat.length) return null;
  const room: Room = {};
  for (let i = 0; i < flat.length; i += 2) room[flat[i]] = flat[i + 1];
  return room;
}

/** Returns the room only when the bearer token belongs to this role. */
export async function openRoom(req: Request, code: string, role: "host" | "candidate"): Promise<Room | Response> {
  const room = isRoomCode(code) ? await readRoom(code) : null;
  if (!room) return Response.json({ error: "This room does not exist or has expired." }, { status: 404 });
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!token || !room[role] || !sameHash(sha(token), room[role])) {
    return Response.json({ error: "You do not have access to this room." }, { status: 401 });
  }
  return room;
}

const questionsOf = (room: Room) => JSON.parse(room.questions) as Question[];

function resultsOf(room: Room) {
  const results: Record<number, Evaluation> = {};
  for (const [field, value] of Object.entries(room)) {
    if (field.startsWith("result:")) results[Number(field.slice(7))] = JSON.parse(value);
  }
  return results;
}

const isPending = (room: Room) => !!room.pending && Date.now() - Number(room.pending) < PENDING_MS;

export function hostView(code: string, room: Room): HostView {
  const questions = questionsOf(room);
  const results = resultsOf(room);
  return {
    code,
    questions,
    results,
    activeId: room.active ? Number(room.active) : null,
    evaluating: isPending(room),
    candidate: !room.candidate ? "none" : Date.now() - Number(room.seen ?? 0) < AWAY_MS ? "online" : "away",
    finished: room.finished === "1",
    shared: room.shared === "1",
    final: room.finished === "1" ? buildFinal(questions, results) : null,
    expiresAt: Number(room.expiresAt),
  };
}

/** Everything the candidate may know. Never add scores, feedback or other questions here. */
export function candidateView(room: Room): CandidateView {
  if (room.finished === "1") {
    if (room.shared !== "1") return { status: "finished" };
    const { average, improvements } = buildFinal(questionsOf(room), resultsOf(room));
    return { status: "shared", score: average, advice: improvements };
  }
  const active = questionsOf(room).find((q) => String(q.id) === room.active);
  if (!active) return { status: "waiting" };
  if (room[`result:${active.id}`]) return { status: "sent" };
  return { status: "question", id: active.id, question: active.question };
}

/** Remembers that the candidate is connected, at most every 8 seconds. */
export async function markSeen(code: string, room: Room) {
  if (Date.now() - Number(room.seen ?? 0) < 8_000) return;
  await run(
    `if redis.call('EXISTS', KEYS[1]) == 1 then redis.call('HSET', KEYS[1], 'seen', ARGV[1]) end return 'ok'`,
    roomKey(code),
    [Date.now()],
  );
}

export async function joinRoom(code: string, address: string) {
  const failures = `joinfail:${sha(address).slice(0, 24)}`;
  if (Number((await redis().get(failures)) ?? 0) >= WRONG_JOINS) return { status: "blocked" as const };

  const token = randomBytes(24).toString("base64url");
  const status = !isRoomCode(code)
    ? "missing"
    : await run(
        `if redis.call('EXISTS', KEYS[1]) == 0 then return 'missing' end
         if redis.call('HGET', KEYS[1], 'finished') == '1' then return 'finished' end
         redis.call('HSETNX', KEYS[1], 'candidate', ARGV[1])
         if redis.call('HGET', KEYS[1], 'candidate') ~= ARGV[1] then return 'full' end
         redis.call('HSET', KEYS[1], 'seen', ARGV[2])
         return 'ok'`,
        roomKey(code),
        [sha(token), Date.now()],
      );
  if (status === "missing") {
    await run(
      `if redis.call('INCR', KEYS[1]) == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end return 'ok'`,
      failures,
      [WRONG_JOINS_SECONDS],
    );
  }
  return { status: status as "ok" | "missing" | "finished" | "full", token };
}

/** Sends a question to the candidate. Asking an answered question again replaces its result. */
export const askQuestion = (code: string, id: number) =>
  run(
    `${IS_PENDING}
     if redis.call('EXISTS', KEYS[1]) == 0 then return 'missing' end
     if redis.call('HGET', KEYS[1], 'finished') == '1' then return 'finished' end
     if pending(ARGV[1], ARGV[2]) then return 'busy' end
     redis.call('HSET', KEYS[1], 'active', ARGV[3])
     redis.call('HDEL', KEYS[1], 'result:' .. ARGV[3])
     return 'ok'`,
    roomKey(code),
    [Date.now(), PENDING_MS, id],
  );

export const finishRoom = (code: string) =>
  run(
    `${IS_PENDING}
     if redis.call('EXISTS', KEYS[1]) == 0 then return 'missing' end
     if pending(ARGV[1], ARGV[2]) then return 'busy' end
     redis.call('HSET', KEYS[1], 'finished', '1')
     redis.call('HDEL', KEYS[1], 'active')
     return 'ok'`,
    roomKey(code),
    [Date.now(), PENDING_MS],
  );

export const shareResult = (code: string) =>
  run(
    `if redis.call('EXISTS', KEYS[1]) == 0 then return 'missing' end
     if redis.call('HGET', KEYS[1], 'finished') ~= '1' then return 'open' end
     redis.call('HSET', KEYS[1], 'shared', '1')
     return 'ok'`,
    roomKey(code),
    [],
  );

/** Reserves the evaluation of one answer, so the same answer never costs two Gemini calls. */
export async function startAnswer(code: string, id: number) {
  const startedAt = Date.now();
  const status = await run(
    `${IS_PENDING}
     if redis.call('EXISTS', KEYS[1]) == 0 then return 'missing' end
     if redis.call('HGET', KEYS[1], 'active') ~= ARGV[3] then return 'changed' end
     if redis.call('HEXISTS', KEYS[1], 'result:' .. ARGV[3]) == 1 then return 'done' end
     if pending(ARGV[1], ARGV[2]) then return 'busy' end
     redis.call('HSET', KEYS[1], 'pending', ARGV[1])
     return 'ok'`,
    roomKey(code),
    [startedAt, PENDING_MS, id],
  );
  return { status, startedAt };
}

/** Saves the result (or nothing, after a failure) and releases the reservation. */
export const endAnswer = (code: string, id: number, startedAt: number, result: Evaluation | null) =>
  run(
    `if redis.call('HGET', KEYS[1], 'pending') ~= ARGV[1] then return 'lost' end
     if ARGV[3] ~= '' then redis.call('HSET', KEYS[1], 'result:' .. ARGV[2], ARGV[3]) end
     redis.call('HDEL', KEYS[1], 'pending')
     return 'ok'`,
    roomKey(code),
    [startedAt, id, result ? JSON.stringify(result) : ""],
  );

export function roomError(status: string): Response {
  const [http, error] = {
    missing: [404, "This room does not exist or has expired."],
    finished: [409, "This interview is finished."],
    full: [409, "This room is full. Another candidate has already joined."],
    blocked: [429, "Too many wrong codes. Wait 10 minutes and try again."],
    busy: [409, "An answer is being checked. Wait a few seconds."],
    changed: [409, "The interviewer moved to another question."],
    open: [409, "Finish the interview first."],
  }[status] ?? [500, "Something went wrong. Please try again."];
  return Response.json({ error }, { status: http as number });
}

/** Hides unexpected storage failures behind a clear message. Logs no content. */
export async function guarded(work: () => Promise<Response>): Promise<Response> {
  try {
    return await work();
  } catch (e) {
    console.error("Room request failed", { name: (e as Error)?.name });
    return Response.json({ error: "The room service does not answer. Please try again." }, { status: 503 });
  }
}
