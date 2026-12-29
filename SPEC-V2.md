# AskMyCV V2 — Interview Rooms

This spec extends the existing app. **Where it conflicts with CLAUDE.md, this file wins** (storage is now allowed, recording is longer, the number of questions is chosen by the host). Update CLAUDE.md at the end.

## Safety for V1
V1 is live and used in class. First run `git tag v1 && git push origin v1`, then work on a branch `v2`. Ask the user before merging and deploying to production. Keep the existing solo mode working.

## Roles
**Host (interviewer)**
1. Enters the class code, clicks "Create room".
2. Uploads the candidate's CV (same contact masking as V1) and chooses the number of questions: **5 to 15** (default 5).
3. Sees a QR code, a join link and a 6-character room code.
4. Sees all questions. Clicking one sends it to the candidate.
5. Sees each transcript, score and feedback. Clicks "Finish" to get the final rating.

**Candidate**
1. Scans the QR with the phone camera (opens the join link), or opens the site and uses "Join a room" (scan QR or type the code).
2. Waits. Sees **only the question the host sent**, with a Record button.
3. Records up to **3 minutes**, stops, sees "Answer sent, waiting for the next question".

The candidate never receives the CV, the other questions, the expected points, the scores or the feedback. Enforce this in the API responses, not only in the UI.

## Questions
Realistic company interview questions, **medium difficulty**, in simple English, personalised with the CV:
- introduction and motivation
- projects: role, difficulties, technical choices
- technical questions on skills listed in the CV
- behavioural questions (teamwork, conflict, deadline, mistake)
- career goals
Avoid trivial questions such as "What is your name?" or "What diploma did you obtain?". No duplicates, mixed categories.

## Recording (important)
3 minutes of 16 kHz WAV is about 5.8 MB, above the Vercel 4.5 MB request limit. Encode in the browser to **mono MP3, 48 kbps** (for example `@breezystack/lamejs`), about 1.1 MB. Show the timer, warn at 2:30, auto-stop at 3:00. Keep the recording if upload or evaluation fails and offer Retry. Set a suitable `maxDuration` on the evaluate route.

## Shared state
- **Upstash Redis free tier** through the Vercel Marketplace (`@upstash/redis`). Guide the user in French for creating it; the user accepts the terms. Check the exact env variable names.
- One room per key, expires after **2 hours**. Store masked CV summary, questions, active question, transcripts, results. Never store audio or the CV file.
- Random host token and candidate token; every room route checks the right one. One candidate per room. Limit wrong join attempts.
- Both pages poll every 3 seconds; stop polling when the tab is hidden or the interview is finished.
- Write results atomically so two updates cannot overwrite each other.

## Final rating (host screen)
Average score out of 10, number of questions answered, score per question, 3 strengths and 3 things to improve. Skipped questions are listed, not counted. A button "Share result with candidate" shows the candidate only the final score and the advice.

## Gemini quota
Keep one call to generate questions and one per answer (plus the existing single 503 fallback). No retry loop. Build the final strengths and advice from the stored results without a new call.

## Order of work
1. Tag v1, create branch, add Redis.
2. Room creation, join by QR/link, question sync.
3. 3-minute recording and MP3, evaluation, host results.
4. Final rating, errors (room expired, candidate disconnected, room full), mobile layout.
5. Test with two browser windows, then ask the user to test with two real devices.

## Done means
- [ ] Two devices can complete an interview of 5 questions
- [ ] 15 questions can be generated
- [ ] A 3-minute recording is accepted and evaluated
- [ ] The candidate's network responses contain no scores or hidden questions
- [ ] Solo mode still works, `npm run build` passes, no secret in the repo
