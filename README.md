# AskMyCV

A web app to practise a job interview in an English class.

1. **Upload**: enter the class code and choose a CV (PDF, PNG or JPG, 3 MB maximum).
2. **Questions**: get 5 interview questions about this CV, from easy to hard.
3. **Answer**: the presenter records a spoken answer (60 seconds maximum) and gets feedback: a score, what was good, what was missing, how to say it better, a model answer and a follow-up question. The explanations can also be shown in French.

## Privacy

- No database and no accounts. Everything stays in the browser tab and disappears when it is closed.
- In a PDF with selectable text, phone numbers, email addresses and address lines are replaced with `[hidden]` in the browser. Only this text is sent. The masking uses simple rules, so unusual formats can be missed.
- Contact details cannot be hidden in an image or a scanned PDF. The app asks for the owner's agreement before sending it.
- CVs and audio are sent to the Google Gemini API. The app does not log them and asks the API not to store them. On the free Gemini tier, Google may use the content to improve its products: see the [Gemini API terms](https://ai.google.dev/gemini-api/terms).

## Run locally

You need Node.js 20.9 or later and a [Gemini API key](https://aistudio.google.com/apikey).

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

Open http://localhost:3000. The microphone only works on localhost or HTTPS. A fake CV for testing is in `samples/sample-cv.pdf`.

## Environment variables

| Name | Description |
| --- | --- |
| `GEMINI_API_KEY` | Secret Gemini API key, used only on the server |
| `GEMINI_MODEL` | Gemini model, `gemini-3.5-flash-lite` by default |
| `GEMINI_FALLBACK_MODEL` | Tried once when the main model is overloaded (503), `gemini-3.1-flash-lite` by default |
| `CLASS_CODE` | Shared password, so only the class can use the API quota |

## Stack

Next.js (App Router), TypeScript, Tailwind CSS, `@google/genai`, `pdfjs-dist`. Hosted on Vercel.

- `src/app/api/questions`: reads the CV and writes the questions
- `src/app/api/evaluate`: transcribes and evaluates an answer
- `src/lib/cv.ts`: PDF text extraction and contact masking (browser)
- `src/lib/audio.ts`: conversion of the recording to 16 kHz mono WAV (browser)
