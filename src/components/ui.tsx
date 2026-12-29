import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement>;

export function PrimaryButton({ className = "", ...props }: Props) {
  return (
    <button
      type="button"
      className={`w-full rounded-xl bg-navy px-6 py-4 text-lg font-semibold text-white hover:bg-navy/90 disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
      {...props}
    />
  );
}

export function SecondaryButton({ className = "", ...props }: Props) {
  return (
    <button
      type="button"
      className={`w-full rounded-xl border border-gray-300 bg-white px-6 py-3 font-medium text-navy hover:bg-navy-light disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
      {...props}
    />
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 ${className}`}>{children}</div>;
}

export function ErrorBox({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-800">
      {children}
    </div>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-4 text-navy">
      <span className="h-6 w-6 animate-spin rounded-full border-3 border-navy-light border-t-navy" />
      {label}
    </div>
  );
}

export function ProgressBar({ step }: { step: 1 | 2 | 3 }) {
  return (
    <ol className="flex gap-2">
      {["Upload", "Questions", "Answer"].map((label, i) => (
        <li key={label} aria-current={step === i + 1 ? "step" : undefined} className="flex-1">
          <div className={`h-2 rounded-full ${i < step ? "bg-accent" : "bg-gray-200"}`} />
          <span className={`mt-2 block text-sm ${i + 1 === step ? "font-semibold text-navy" : "text-gray-500"}`}>
            {i + 1}. {label}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function Page({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-6 px-4 py-6 sm:py-10">
      <Link href="/" className="inline-block text-lg font-bold text-navy">AskMyCV</Link>
      {children}
    </main>
  );
}
