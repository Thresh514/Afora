"use client";

import { useState } from "react";
import { CAREER_RESUME_EXTENSIONS, isAllowedResume } from "@/lib/career-application";
import type { CareerJob } from "@/lib/careers";

const fieldClass =
  "mt-2 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-afora focus:ring-2 focus:ring-afora/20";

export default function CareerApplicationForm({ job }: { job: CareerJob }) {
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [resumeName, setResumeName] = useState("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const form = event.currentTarget;
    const data = new FormData(form);
    const fullName = String(data.get("fullName") || "").trim();
    const email = String(data.get("email") || "").trim();
    const resume = data.get("resume");

    if (!fullName || !email) {
      setError("Name and email are required.");
      return;
    }
    if (resume instanceof File && resume.size > 0 && !isAllowedResume(resume)) {
      setError("Resume must be a PDF or Word file, 10 MB or smaller.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/careers/apply", { method: "POST", body: data });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(payload?.error || "Could not submit the application. Please try again.");
        return;
      }
      setSubmitted(true);
      form.reset();
      setResumeName("");
    } catch {
      setError("Could not submit the application. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div id="apply" className="rounded-2xl border border-gray-200 bg-white p-6 md:p-8">
        <h2 className="font-serif text-2xl font-bold text-gray-900">Application received</h2>
        <p className="mt-3 text-base leading-7 text-gray-600">
          Thanks for applying to {job.title}. We will follow up by email.
        </p>
      </div>
    );
  }

  return (
    <form
      id="apply"
      onSubmit={onSubmit}
      className="rounded-2xl border border-gray-200 bg-white p-6 md:p-8"
    >
      <h2 className="font-serif text-2xl font-bold text-gray-900">Apply</h2>
      <p className="mt-3 text-sm leading-6 text-gray-600">
        Name and email are required. Portfolio, resume, and other links are optional.
      </p>

      <input type="hidden" name="jobSlug" value={job.slug} />
      <div className="hidden" aria-hidden>
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <label className="block text-sm font-medium text-gray-800">
          Full name
          <input className={fieldClass} name="fullName" autoComplete="name" required />
        </label>
        <label className="block text-sm font-medium text-gray-800">
          Email
          <input className={fieldClass} type="email" name="email" autoComplete="email" required />
        </label>
        <label className="block text-sm font-medium text-gray-800">
          Phone <span className="font-normal text-gray-400">Optional</span>
          <input className={fieldClass} type="tel" name="phone" autoComplete="tel" />
        </label>
        <label className="block text-sm font-medium text-gray-800">
          School or affiliation <span className="font-normal text-gray-400">Optional</span>
          <input className={fieldClass} name="affiliation" />
        </label>
        <label className="block text-sm font-medium text-gray-800 md:col-span-2">
          Portfolio <span className="font-normal text-gray-400">Optional</span>
          <input
            className={fieldClass}
            name="portfolioUrl"
            placeholder="https://"
            inputMode="url"
          />
        </label>
        <label className="block text-sm font-medium text-gray-800 md:col-span-2">
          LinkedIn or other profile <span className="font-normal text-gray-400">Optional</span>
          <input className={fieldClass} name="linkedinUrl" placeholder="https://" inputMode="url" />
        </label>
        <label className="block text-sm font-medium text-gray-800 md:col-span-2">
          Other links <span className="font-normal text-gray-400">Optional</span>
          <textarea
            className={`${fieldClass} min-h-[88px]`}
            name="otherLinks"
            placeholder="UGC samples, social accounts, or anything else we should see"
          />
        </label>
        <label className="block text-sm font-medium text-gray-800 md:col-span-2">
          Resume <span className="font-normal text-gray-400">Optional</span>
          <input
            className={`${fieldClass} file:mr-3 file:rounded-lg file:border-0 file:bg-afora/10 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-afora`}
            type="file"
            name="resume"
            accept={CAREER_RESUME_EXTENSIONS.join(",")}
            onChange={(event) => setResumeName(event.target.files?.[0]?.name || "")}
          />
          {resumeName ? <span className="mt-2 block text-xs text-gray-500">{resumeName}</span> : null}
        </label>
        <label className="block text-sm font-medium text-gray-800 md:col-span-2">
          Short note <span className="font-normal text-gray-400">Optional</span>
          <textarea
            className={`${fieldClass} min-h-[120px]`}
            name="note"
            placeholder="UGC, sales, or PR experience, or why this role fits"
          />
        </label>
      </div>

      {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}

      <button
        type="submit"
        disabled={submitting}
        className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-afora px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-afora-hover disabled:cursor-not-allowed disabled:opacity-60 md:w-auto md:px-8"
      >
        {submitting ? "Submitting..." : "Submit application"}
      </button>
    </form>
  );
}
