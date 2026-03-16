"use client";

import { startTransition, useState } from "react";
import { useRouter } from "next/navigation";

export function AnalysisForm() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ url })
      });

      const data = (await response.json()) as {
        job_id?: string;
        report_id?: string;
        error?: { message?: string };
      };

      if (response.status === 409 && data.report_id) {
        startTransition(() => {
          router.push(`/reports/${data.report_id}?job=${data.job_id ?? ""}`);
        });
        return;
      }

      if (!response.ok || !data.report_id) {
        throw new Error(data.error?.message || "분석 요청에 실패했습니다.");
      }

      startTransition(() => {
        router.push(`/reports/${data.report_id}?job=${data.job_id ?? ""}`);
      });
    } catch (submissionError) {
      const message = submissionError instanceof Error ? submissionError.message : "예상하지 못한 오류가 발생했습니다.";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="analysis-form panel grid gap-4 px-6 py-6 md:px-8">
      <div className="grid gap-2">
        <label htmlFor="url" className="text-sm font-semibold">
          사이트 URL
        </label>

        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <input
            id="url"
            name="url"
            type="text"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="example.com"
            className="min-w-0 flex-1 px-4 py-3 outline-none transition"
          />

          <button type="submit" disabled={isSubmitting} className="primary-button w-full shrink-0 text-sm disabled:cursor-not-allowed md:w-auto md:px-7">
            {isSubmitting ? "분석 중..." : "분석"}
          </button>
        </div>
      </div>

      {error ? (
        <p className="rounded-2xl border border-[var(--danger)]/30 bg-red-50 px-4 py-3 text-sm text-[var(--danger)]">{error}</p>
      ) : null}
    </form>
  );
}
