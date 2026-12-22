// Creates samples/sample-cv.pdf, a fake CV used for testing. Run: node samples/make-sample-cv.mjs
import { writeFileSync } from "node:fs";

const lines = [
  [20, "Lina Example"],
  [11, "Computer science student"],
  [11, "Address: 12 Garden Street, 10000 Sampletown"],
  [11, "Phone: +212 600 000 000   Email: lina.example@example.com"],
  [14, "Education"],
  [11, "2023 - 2026  Bachelor in Computer Science, Sampletown University"],
  [11, "09.2020 - 06.2023  High school diploma, Mathematics, Example High School"],
  [14, "Projects"],
  [11, "Library App (2025): a web app to borrow books, built with React and Node.js in a team of 4"],
  [11, "Weather Station (2024): a small Arduino station that sends temperature data to a website"],
  [14, "Experience"],
  [11, "Summer internship at Sample Web Agency, July 2025: fixed bugs and wrote tests for 3 client sites"],
  [14, "Skills"],
  [11, "JavaScript, Python, SQL, Git, teamwork, public speaking"],
  [14, "Languages"],
  [11, "Arabic (native), French (fluent), English (B1)"],
  [14, "Goal"],
  [11, "Looking for a 6-month internship in web development to learn how professional teams work"],
];

let y = 800;
let content = "BT\n";
for (const [size, text] of lines) {
  y -= size + 14;
  content += `/F1 ${size} Tf 1 0 0 1 50 ${y} Tm (${text.replace(/[\\()]/g, "\\$&")}) Tj\n`;
}
content += "ET";

const objects = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
  `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
];
let pdf = "%PDF-1.4\n";
const offsets = objects.map((o, i) => {
  const at = pdf.length;
  pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  return at;
});
const xref = pdf.length;
pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
pdf += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
writeFileSync(new URL("./sample-cv.pdf", import.meta.url), pdf, "latin1");
