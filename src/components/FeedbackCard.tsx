"use client";

import { useState } from "react";
import type { Evaluation } from "@/lib/types";
import { Card } from "./ui";

export const VERDICTS = {
  good: { label: "Good answer", style: "bg-green-100 text-green-800" },
  partial: { label: "Almost there", style: "bg-orange-100 text-orange-800" },
  weak: { label: "Needs work", style: "bg-red-100 text-red-800" },
};

function List({ title, items, mark }: { title: string; items: string[]; mark: string }) {
  if (!items.length) return null;
  return (
    <section>
      <h2 className="font-semibold text-navy">{title}</h2>
      <ul className="mt-2 space-y-2">
        {items.map((item) => (
          <li key={item} className="flex gap-2"><span aria-hidden className="text-accent">{mark}</span>{item}</li>
        ))}
      </ul>
    </section>
  );
}

export function FeedbackCard({ evaluation: e }: { evaluation: Evaluation }) {
  const [french, setFrench] = useState(false);
  const verdict = VERDICTS[e.verdict];
  return (
    <Card className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <span className={`rounded-full px-4 py-2 font-semibold ${verdict.style}`}>{verdict.label}</span>
        <span className="text-2xl font-bold text-navy">{e.score}<span className="text-base font-normal text-gray-500"> / 10</span></span>
      </div>

      <label className="flex cursor-pointer items-center gap-3 text-gray-700">
        <input type="checkbox" checked={french} onChange={(ev) => setFrench(ev.target.checked)} className="h-5 w-5 accent-accent" />
        Explain in French
      </label>

      <List title="What was good" items={french ? e.strengthsFr : e.strengths} mark="✓" />
      <List title="What was missing" items={french ? e.missingFr : e.missing} mark="+" />

      {e.languageTips.length > 0 && (
        <section>
          <h2 className="font-semibold text-navy">Say it better</h2>
          <ul className="mt-2 space-y-3">
            {e.languageTips.map((tip) => (
              <li key={tip.said} className="rounded-xl bg-gray-50 p-3">
                <span className="block text-gray-500">You said: “{tip.said}”</span>
                <span className="block font-medium text-accent">Better: “{tip.better}”</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="font-semibold text-navy">Model answer</h2>
        <p className="mt-2 rounded-xl bg-navy-light p-4">{e.modelAnswer}</p>
      </section>

      <section>
        <h2 className="font-semibold text-navy">Follow-up question</h2>
        <p className="mt-2">{e.followUpQuestion}</p>
      </section>

      <details>
        <summary className="cursor-pointer font-semibold text-navy">What we heard</summary>
        <p className="mt-2 text-gray-600">“{e.transcript}”</p>
      </details>
    </Card>
  );
}
