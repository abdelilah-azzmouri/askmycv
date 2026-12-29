# AskMyCV

A web app to practise a job interview in an English class, with two devices or alone.

## Interview rooms

1. The **interviewer** enters the class code, uploads the candidate's CV and chooses 5 to 15 questions.
2. The **candidate** scans the QR code, or types the room code in "Join a room".
3. The interviewer sends the questions one by one. The candidate sees only the current question and records an answer of up to 3 minutes.
4. The interviewer sees each transcript, score and feedback, then the final rating, and can share the final score and the advice with the candidate.

A room has one candidate and is deleted after 2 hours.

## Solo mode

1. **Upload**: enter the class code and choose a CV (PDF, PNG or JPG, 3 MB maximum).
2. **Questions**: get 5 interview questions about this CV, from easy to hard.
3. **Answer**: the presenter records a spoken answer (60 seconds maximum) and gets feedback: a score, what was good, what was missing, how to say it better, a model answer and a follow-up question. The explanations can also be shown in French.

## Privacy

- No accounts. In solo mode, everything stays in the browser tab.
- A room is stored in Upstash Redis for 2 hours: a summary of the CV without contact details, the questions, the transcripts and the results. The audio and the CV file are never stored.
- The candidate's device never receives the CV, the other questions, the scores or the feedback, except the final score and the advice if the interviewer shares them.
- In a PDF with selectable text, phone numbers, email addresses and address lines are replaced with `[hidden]` in the browser. Only this text is sent. The masking uses simple rules, so unusual formats can be missed.
- Contact details cannot be hidden in an image or a scanned PDF. The app asks for the owner's agreement before sending it.
- CVs and audio are sent to the Google Gemini API. The app does not log them and asks the API not to store them. On the free Gemini tier, Google may use the content to improve its products: see the [Gemini API terms](https://ai.google.dev/gemini-api/terms).

## Run locally

You need Node.js 20.9 or later and a [Gemini API key](https://aistudio.google.com/apikey).

```bash
npm install
cp .env.example .env.local   # then fill in the values
npx vercel env pull .env.development.local   # optional: gets the Redis values from Vercel
npm run dev
```

Open http://localhost:3000. The microphone only works on localhost or HTTPS. A fake CV for testing is in `samples/sample-cv.pdf`.

## Environment variables

| Name | Description |
| --- | --- |
| `GEMINI_API_KEY` | Secret Gemini API key, used only on the server |
| `GEMINI_MODEL` | Gemini model, `gemini-3.5-flash-lite` by default |
| `GEMINI_FALLBACK_MODEL` | Tried once when the main model is overloaded (503), `gemini-3.1-flash-lite` by default |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Upstash Redis for the rooms, created by the Upstash integration in the Vercel Marketplace |
| `CLASS_CODE` | Shared password, so only the class can use the API quota |

## Stack

Next.js (App Router), TypeScript, Tailwind CSS, `@google/genai`, `pdfjs-dist`, `@upstash/redis`. Hosted on Vercel.

- `src/app/api/questions`: reads the CV and writes the questions
- `src/app/api/evaluate`: transcribes and evaluates an answer in solo mode
- `src/app/api/rooms`: room creation, and the host and candidate routes
- `src/server/rooms.ts`: room storage, tokens, and what each role may see
- `src/lib/cv.ts`: PDF text extraction and contact masking (browser)
- `src/lib/audio.ts`: conversion of the recording to WAV or MP3 (browser)
