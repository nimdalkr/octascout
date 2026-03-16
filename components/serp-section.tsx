"use client";

import { useEffect, useState } from "react";

import type { SerpProvider, SerpQuerySnapshot } from "@/lib/types/serp";

type SerpSectionProps = {
  reportId: string;
};

type SerpApiResponse = {
  report_id: string;
  keywords: string[];
  providers: SerpProvider[];
  snapshots: SerpQuerySnapshot[];
  unavailable_reasons: string[];
  error?: {
    message?: string;
  };
};

function providerLabel(provider: SerpProvider) {
  return provider === "google" ? "Google" : "Naver";
}

export function SerpSection({ reportId }: SerpSectionProps) {
  const [data, setData] = useState<SerpApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoading(true);

      try {
        const response = await fetch(`/api/reports/${reportId}/serp`, {
          cache: "no-store"
        });
        const payload = (await response.json()) as SerpApiResponse;

        if (cancelled) return;

        if (!response.ok) {
          throw new Error(payload.error?.message || "검색결과를 불러오지 못했습니다.");
        }

        setData(payload);
        setError(null);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "검색결과를 불러오지 못했습니다.");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [reportId]);

  if (isLoading) {
    return (
      <section className="panel px-6 py-8 md:px-8">
        <h2 className="text-2xl font-semibold">8. 네이버·구글 검색결과는 어떠한가</h2>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">Google/Naver 검색결과를 불러오는 중입니다.</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="panel px-6 py-8 md:px-8">
        <h2 className="text-2xl font-semibold">8. 네이버·구글 검색결과는 어떠한가</h2>
        <p className="mt-3 text-sm leading-6 text-[var(--danger)]">{error}</p>
      </section>
    );
  }

  const snapshots = data?.snapshots || [];
  const unavailableReasons = data?.unavailable_reasons || [];

  return (
    <section className="panel px-6 py-8 md:px-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold">8. 네이버·구글 검색결과는 어떠한가</h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--muted)]">
            리포트에서 추출한 핵심 키워드를 기준으로 Google과 Naver의 검색결과 스냅샷을 확인합니다.
          </p>
        </div>
        <span className="badge">{data?.providers.length ? `${data.providers.length}개 엔진 연결` : "연결 대기"}</span>
      </div>

      {data?.keywords.length ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {data.keywords.map((keyword) => (
            <span
              key={keyword}
              className="rounded-full border border-[var(--border)] bg-[var(--panel-strong)] px-3 py-1 text-xs text-[var(--text)]"
            >
              {keyword}
            </span>
          ))}
        </div>
      ) : null}

      {unavailableReasons.length ? (
        <div className="mt-5 rounded-[20px] border border-[var(--border)] bg-white/60 px-4 py-4 text-sm text-[var(--muted)]">
          {unavailableReasons.map((reason) => (
            <div key={reason}>{reason}</div>
          ))}
        </div>
      ) : null}

      <div className="mt-6 space-y-6">
        {snapshots.map((snapshot) => (
          <article key={`${snapshot.provider}-${snapshot.query}`} className="rounded-[22px] border border-[var(--border)] bg-white/70 p-5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="badge">{providerLabel(snapshot.provider)}</span>
              <h3 className="text-lg font-semibold">{snapshot.query}</h3>
            </div>

            <div className="mt-4 space-y-3">
              {snapshot.results.length ? (
                snapshot.results.map((result) => (
                  <a
                    key={`${result.rank}-${result.link}`}
                    href={result.link}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-[18px] border border-[var(--border)] bg-[var(--panel-strong)] px-4 py-4 transition hover:border-[var(--accent)]"
                  >
                    <div className="text-xs text-[var(--muted)]">
                      {result.rank}. {result.displayLink || result.link}
                    </div>
                    <div className="mt-2 font-semibold text-[var(--text)]">{result.title || result.link}</div>
                    <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{result.snippet || "요약 문구가 제공되지 않았습니다."}</p>
                  </a>
                ))
              ) : (
                <p className="text-sm text-[var(--muted)]">이 키워드에 대한 검색결과를 가져오지 못했습니다.</p>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
