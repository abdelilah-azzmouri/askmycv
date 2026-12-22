const HIDDEN = "[hidden]";

const EMAIL = /[\w.+-]+\s?@\s?[\w-]+(?:\.[\w-]+)+/g;
const LABELLED_PHONE = /\b(phone|telephone|téléphone|tél|tel|mobile|gsm|whatsapp)\b([^\d+\n]{0,12})(\+?\d[\d\s().\/-]{4,}\d)/giu;
const PHONE = /(?:\+|\(\+?)?\d[\d\s().\/-]{6,}\d/g;
const DATE = /(?:\b\d{1,2}[./-]){0,2}\b(?:19|20)\d{2}\b/g;

const LABELLED_ADDRESS = /^\W*(address|adresse|home address|postal address|domicile)\b\s*[:\-–]?/iu;
const STREET_WORDS =
  "street|avenue|road|boulevard|lane|square|rue|allée|chemin|impasse|route|quartier|hay|derb|douar|lotissement|résidence|residence|immeuble|appartement|apartment";
// Words that show the line is a sentence, not a street name ("10 years on the road")
const NOT_A_NAME = "(?:in|on|for|an?|with|and|the|at|to|years?|months?)\\s";
// "12 Garden Street", "12 bis, rue des Fleurs", "Hay Salam N° 12", "24 Main St."
const NUMBER_THEN_STREET = new RegExp(
  `(?<![\\p{L}\\d])\\d{1,5}(?:\\s?(?:bis|ter))?[\\s,]+(?:(?!${NOT_A_NAME})[\\p{L}'’.-]+\\s+){0,3}(?:${STREET_WORDS})(?![\\p{L}])`, "iu");
const STREET_THEN_NUMBER = new RegExp(
  `(?<![\\p{L}])(?:quartier|hay|derb|douar|lotissement|résidence|residence|immeuble|appartement|apartment|rue)\\s.{0,40}?(?:n°|nº|no\\.?)?\\s*(?!(?:19|20)\\d{2}(?!\\d))(?<!\\d)\\d+`, "iu");
const SHORT_STREET = /\b\d{1,5}\s+(?:[\p{L}'’.-]+\s+){1,3}(?:st|rd|ave|av|blvd|bd|ln|dr)\b\.?(?=\s*(?:,|$))/iu;

function looksLikePhone(match: string) {
  const digits = match.replace(/\D/g, "").length;
  if (match.trim().startsWith("+")) return digits >= 8;
  if (digits < 9 || digits > 15) return false;
  // "09.2021 - 06.2023" is a period, not a phone number
  return match.replace(DATE, "").replace(/\D/g, "").length >= 6;
}

/** Replaces emails, phone numbers and address lines with [hidden]. Runs in the browser. */
export function maskContacts(text: string): string {
  return text
    .split("\n")
    .map((line) => {
      if (
        LABELLED_ADDRESS.test(line) ||
        NUMBER_THEN_STREET.test(line) ||
        STREET_THEN_NUMBER.test(line) ||
        SHORT_STREET.test(line)
      ) {
        return HIDDEN;
      }
      return line
        .replace(EMAIL, HIDDEN)
        .replace(LABELLED_PHONE, (_m, label, gap) => `${label}${gap}${HIDDEN}`)
        .replace(PHONE, (m) => (looksLikePhone(m) ? HIDDEN : m));
    })
    .join("\n");
}

/** Reads the selectable text of a PDF. Returns "" for a scanned PDF. */
export async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();

  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await task.promise;
    let text = "";
    for (let n = 1; n <= Math.min(pdf.numPages, 6); n++) {
      const content = await (await pdf.getPage(n)).getTextContent();
      let lastY: number | null = null;
      let lastEnd = 0;
      for (const item of content.items) {
        if (!("str" in item)) continue;
        const x = item.transform[4];
        const y = item.transform[5];
        const size = item.height || 10;
        // A new row or a wide gap (another column) starts a new line, so masking one
        // address line never removes the text next to it.
        if (lastY !== null && (Math.abs(y - lastY) > size * 0.5 || x - lastEnd > size * 2.5 || x < lastEnd - size * 2)) {
          text += "\n";
        }
        text += item.str;
        if (item.str.trim()) {
          lastY = y;
          lastEnd = x + item.width;
        }
      }
      text += "\n";
    }
    text = text.replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
    return text.replace(/\s/g, "").length >= 150 ? text : "";
  } finally {
    await task.destroy();
  }
}
