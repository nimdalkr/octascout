"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type PendingReportProps = {
  jobId: string;
  siteName: string | null;
  label: string;
  targetUrl: string;
  initialStatus: string;
};

type JobStatusResponse = {
  status: string;
  progress_percent?: number;
  current_stage?: string;
  error?: {
    code: string;
    message: string;
  } | null;
};

function mapStatusLabel(status: string) {
  switch (status) {
    case "queued":
      return "대기 중";
    case "crawling":
      return "사이트 수집 중";
    case "extracting":
      return "데이터 정리 중";
    case "classifying":
      return "사이트 분류 중";
    case "analyzing":
      return "분석 중";
    case "validating":
      return "검증 중";
    case "completed":
      return "완료";
    case "failed":
      return "실패";
    default:
      return status;
  }
}

function stageDescription(status: string) {
  switch (status) {
    case "queued":
      return "분석 요청이 접수되었고 워커가 작업을 시작할 준비를 하고 있습니다.";
    case "crawling":
      return "사이트의 주요 페이지와 본문 콘텐츠를 수집하고 있습니다.";
    case "extracting":
      return "제목, CTA, 키워드, 구조 신호를 정리하고 있습니다.";
    case "classifying":
      return "사이트 유형과 분석 프레임을 결정하고 있습니다.";
    case "analyzing":
      return "핵심 상품, 타깃, 전환 구조, SEO 신호를 분석하고 있습니다.";
    case "validating":
      return "최종 리포트를 검증하고 화면에 표시할 준비를 하고 있습니다.";
    case "failed":
      return "분석 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.";
    default:
      return "리포트 생성이 계속 진행되고 있습니다.";
  }
}

function progressFallback(status: string) {
  switch (status) {
    case "queued":
      return 8;
    case "crawling":
      return 24;
    case "extracting":
      return 48;
    case "classifying":
      return 62;
    case "analyzing":
      return 78;
    case "validating":
      return 92;
    case "completed":
      return 100;
    case "failed":
      return 100;
    default:
      return 12;
  }
}

function stageAccent(status: string) {
  switch (status) {
    case "queued":
      return "from-amber-200 via-orange-100 to-transparent";
    case "crawling":
      return "from-sky-200 via-cyan-100 to-transparent";
    case "extracting":
      return "from-emerald-200 via-lime-100 to-transparent";
    case "classifying":
      return "from-teal-200 via-emerald-100 to-transparent";
    case "analyzing":
      return "from-rose-200 via-orange-100 to-transparent";
    case "validating":
      return "from-violet-200 via-fuchsia-100 to-transparent";
    case "failed":
      return "from-red-200 via-rose-100 to-transparent";
    default:
      return "from-stone-200 via-white to-transparent";
  }
}

function stageGlyph(status: string) {
  switch (status) {
    case "queued":
      return "대기";
    case "crawling":
      return "수집";
    case "extracting":
      return "정리";
    case "classifying":
      return "분류";
    case "analyzing":
      return "분석";
    case "validating":
      return "검증";
    case "failed":
      return "오류";
    default:
      return "준비";
  }
}

function LoadingIllustration({ status }: { status: string }) {
  return (
    <div className="loading-illustration">
      <div className={`loading-halo bg-gradient-to-br ${stageAccent(status)}`} />
      <div className="loading-orbit loading-orbit-outer" />
      <div className="loading-orbit loading-orbit-inner" />
      <div className="loading-core">
        <span>{stageGlyph(status)}</span>
      </div>
      <div className="loading-pulse loading-pulse-a" />
      <div className="loading-pulse loading-pulse-b" />
      <div className="loading-pulse loading-pulse-c" />
    </div>
  );
}

export function ReportPending({
  jobId,
  siteName,
  label,
  targetUrl,
  initialStatus
}: PendingReportProps) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [progress, setProgress] = useState(progressFallback(initialStatus));
  const [currentStage, setCurrentStage] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const refreshRequested = useRef(false);
  const transientFailureCount = useRef(0);

  useEffect(() => {
    let cancelled = false;

    async function poll() {
      try {
        const response = await fetch(`/api/analyze/${jobId}`, {
          cache: "no-store"
        });

        const payload = (await response.json()) as JobStatusResponse;

        if (cancelled) {
          return;
        }

        if (!response.ok) {
          transientFailureCount.current += 1;

          if (response.status === 404 || payload.error?.code === "JOB_NOT_FOUND") {
            setErrorMessage(payload.error?.message ?? "분석 작업 정보를 찾을 수 없습니다.");
            return;
          }

          setErrorMessage(
            transientFailureCount.current >= 3
              ? payload.error?.message ?? "분석 작업 정보를 불러오지 못했습니다."
              : "상태 확인이 잠시 지연되고 있습니다. 계속 다시 시도합니다."
          );
          return;
        }

        transientFailureCount.current = 0;
        setStatus(payload.status);
        setProgress(payload.progress_percent ?? progressFallback(payload.status));
        setCurrentStage(payload.current_stage ?? "");
        setErrorMessage(payload.error?.message ?? null);

        if (payload.status === "completed" && !refreshRequested.current) {
          refreshRequested.current = true;
          setIsRefreshing(true);
          router.refresh();
        }
      } catch {
        if (cancelled) {
          return;
        }

        transientFailureCount.current += 1;
        setErrorMessage(
          transientFailureCount.current >= 3
            ? "분석 작업 정보를 불러오지 못했습니다."
            : "상태 확인이 잠시 지연되고 있습니다. 계속 다시 시도합니다."
        );
      }
    }

    void poll();

    const intervalId = window.setInterval(() => {
      if (!refreshRequested.current) {
        void poll();
      }
    }, 3000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [jobId, router]);

  const title = siteName || label || "생성 중인 리포트";
  const isFailed = status === "failed";
  const safeProgress = Math.min(Math.max(progress, 0), 100);

  return (
    <main className="space-y-6">
      <section className="panel px-6 py-8 md:px-8">
        <div className="grid gap-8 md:grid-cols-[0.9fr_1.1fr] md:items-center">
          <div className="flex justify-center">
            <LoadingIllustration status={status} />
          </div>

          <div>
            <span className="eyebrow">분석 진행 중</span>
            <h1 className="mt-4 text-3xl font-semibold md:text-5xl">{title}</h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[var(--muted)]">
              {isRefreshing
                ? "리포트가 생성되어 결과 화면으로 전환하고 있습니다."
                : stageDescription(status)}
            </p>
            {currentStage && !isRefreshing ? (
              <p className="mt-3 text-sm text-[var(--muted)]">{currentStage}</p>
            ) : null}

            <div className="mt-6 flex flex-wrap gap-3 text-sm">
              <span className="badge">{mapStatusLabel(status)}</span>
              <span className="badge">{targetUrl}</span>
            </div>

            <div className="mt-6 space-y-3">
              <div className="flex items-center justify-between text-sm text-[var(--muted)]">
                <span>진행률</span>
                <span>{safeProgress}%</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-white/80">
                <div className="loading-progress-bar h-full rounded-full" style={{ width: `${safeProgress}%` }} />
              </div>
            </div>

            {errorMessage ? (
              <p className="mt-4 rounded-2xl border border-[var(--danger)]/30 bg-red-50 px-4 py-3 text-sm text-[var(--danger)]">
                {errorMessage}
              </p>
            ) : null}

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/reports"
                className="inline-flex rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white"
              >
                리포트 목록으로
              </Link>
              {isFailed ? (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="inline-flex rounded-full border border-[var(--border)] px-5 py-3 text-sm font-semibold"
                >
                  다시 확인하기
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
