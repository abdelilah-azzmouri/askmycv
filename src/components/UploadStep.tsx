"use client";

import { useState, type ReactNode } from "react";
import type { CvSource } from "@/lib/api";
import { extractPdfText, maskContacts } from "@/lib/cv";
import { MAX_FILE_BYTES } from "@/lib/types";
import { Card, ErrorBox, PrimaryButton, SecondaryButton, Spinner } from "./ui";

const TYPES = ["application/pdf", "image/png", "image/jpeg"];

type Props = {
  classCode: string;
  onClassCode: (code: string) => void;
  loading: boolean;
  error: string;
  onSubmit: (cv: CvSource) => void;
  title: string;
  subtitle: string;
  submitLabel: string;
  /** Extra fields, shown before the main button. */
  children?: ReactNode;
};

export function UploadStep(props: Props) {
  const { classCode, onClassCode, loading, error, onSubmit, title, subtitle, submitLabel, children } = props;
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [reading, setReading] = useState(false);
  const [askConsent, setAskConsent] = useState(false);
  const [dragging, setDragging] = useState(false);

  function chooseFile(f: File | undefined) {
    if (!f) return;
    setAskConsent(false);
    setFile(null);
    if (!TYPES.includes(f.type)) return setFileError("Please choose a PDF, PNG or JPG file.");
    if (f.size > MAX_FILE_BYTES) return setFileError("This file is too big. The maximum is 3 MB.");
    setFileError("");
    setFile(f);
  }

  async function submit() {
    if (!file) return;
    if (file.type !== "application/pdf") return setAskConsent(true);
    setReading(true);
    try {
      const text = await extractPdfText(file);
      if (text) onSubmit({ text: maskContacts(text) });
      else setAskConsent(true);
    } catch {
      setFileError("We cannot read this PDF. Please try another file.");
    } finally {
      setReading(false);
    }
  }

  const busy = loading || reading;

  return (
    <Card className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy">{title}</h1>
        <p className="mt-1 text-gray-600">{subtitle}</p>
      </div>

      <label className="block">
        <span className="font-medium text-navy">Class code</span>
        <input
          value={classCode}
          onChange={(e) => onClassCode(e.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-3 text-lg outline-none focus:border-navy"
        />
      </label>

      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!busy) chooseFile(e.dataTransfer.files[0]);
        }}
        className={`block cursor-pointer rounded-xl border-2 border-dashed px-4 py-10 text-center focus-within:border-navy ${
          dragging ? "border-accent bg-navy-light" : "border-gray-300 bg-gray-50"
        }`}
      >
        <input
          type="file"
          accept={TYPES.join(",")}
          disabled={busy}
          onChange={(e) => {
            chooseFile(e.target.files?.[0]);
            e.target.value = "";
          }}
          className="sr-only"
        />
        <span className="block break-words font-semibold text-navy">{file ? file.name : "Choose or drop a CV"}</span>
        <span className="mt-1 block text-sm text-gray-500">
          {file ? "Click to change the file" : "PDF, PNG or JPG, 3 MB maximum"}
        </span>
      </label>

      <p className="text-sm text-gray-500">
        In a PDF with text, phone numbers, emails and addresses are hidden before sending.
      </p>

      {children}

      {(fileError || error) && <ErrorBox>{fileError || error}</ErrorBox>}

      {busy ? (
        <Spinner label={reading ? "Reading the CV..." : "Writing the questions..."} />
      ) : askConsent && file ? (
        <div className="space-y-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
          <p className="text-amber-950">
            Contact details cannot be hidden in this file. Does its owner agree to send it to Google&apos;s AI?
          </p>
          <div className="flex gap-3">
            <SecondaryButton onClick={() => { setAskConsent(false); setFile(null); }}>No</SecondaryButton>
            <PrimaryButton className="py-3" onClick={() => onSubmit({ file })}>Yes</PrimaryButton>
          </div>
        </div>
      ) : (
        <PrimaryButton disabled={!file || !classCode.trim()} onClick={submit}>{submitLabel}</PrimaryButton>
      )}
    </Card>
  );
}
