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
      const message =
        submissionError instanceof Error ? submissionError.message : "예상하지 못한 오류가 발생했습니다.";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="panel grid gap-6 px-6 py-8 md:px-8">
      <div className="grid gap-2">
        <label htmlFor="url" className="text-sm font-semibold">
          사이트 URL
        </label>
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
          className="rounded-2xl border border-[var(--border)] bg-white px-4 py-3 outline-none transition focus:border-[var(--accent)]"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isSubmitting ? "분석 작업 등록 중..." : "분석 실행"}
        </button>
        <p className="text-sm text-[var(--muted)]">
          현재는 데이터베이스와 백그라운드 워커가 연결된 상태에서 실제 분석이 진행됩니다.
        </p>
      </div>

      {error ? (
        <p className="rounded-2xl border border-[var(--danger)]/30 bg-red-50 px-4 py-3 text-sm text-[var(--danger)]">
          {error}
        </p>
      ) : null}
    </form>
  );
}
