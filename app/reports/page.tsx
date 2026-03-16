import Link from "next/link";

import { listReports } from "@/lib/server/reports";

function mapStatusLabel(status: string) {
  switch (status) {
    case "queued":
      return "대기 중";
    case "crawling":
      return "수집 중";
    case "extracting":
      return "추출 중";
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

function mapSiteTypeLabel(siteType: string | null) {
  switch (siteType) {
    case "exchange_platform":
      return "거래소";
    case "marketplace":
      return "마켓플레이스";
    case "tool_utility":
      return "툴/유틸리티";
    case "landing_leadgen":
      return "랜딩/리드수집";
    case "community":
      return "커뮤니티";
    case "corporate_brand":
      return "기업/브랜드";
    case "ecommerce_store":
      return "쇼핑몰";
    case "saas_platform":
      return "SaaS/플랫폼";
    case "content_media":
      return "콘텐츠/미디어";
    case "mixed":
      return "혼합형";
    case "unknown":
      return "판단 보류";
    default:
      return null;
  }
}

export default async function ReportsPage() {
  const data = await listReports({});

  return (
    <main className="space-y-6">
      <section className="panel px-6 py-8 md:px-8">
        <span className="eyebrow">저장된 리포트</span>
        <h1 className="mt-4 text-3xl font-semibold md:text-5xl">분석 이력</h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-[var(--muted)]">
          완료된 리포트와 진행 중인 분석이 모두 이곳에 표시됩니다. 데이터베이스가 아직
          연결되지 않은 경우에는 샘플 리포트가 대신 보일 수 있습니다.
        </p>
      </section>

      <section className="grid-cards">
        {data.items.map((report) => (
          <Link key={report.reportId} href={`/reports/${report.reportId}`} className="report-link-card panel p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-xl font-semibold">
                  {(report.siteName ?? report.label) || "제목 없는 리포트"}
                </div>
                <div className="mt-2 text-sm text-[var(--muted)]">{report.targetUrl}</div>
              </div>
              <span className="badge">{mapSiteTypeLabel(report.siteType) ?? mapStatusLabel(report.status)}</span>
            </div>
            <div className="mt-5 flex items-center justify-between text-sm text-[var(--muted)]">
              <span>{mapStatusLabel(report.status)}</span>
              <span>{report.updatedAt}</span>
            </div>
          </Link>
        ))}
      </section>

      {data.items.length === 0 ? (
        <section className="panel px-6 py-8 md:px-8">
          <h2 className="text-2xl font-semibold">아직 리포트가 없습니다</h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--muted)]">
            분석 페이지에서 첫 경쟁사 URL을 등록하면 대기 중인 작업과 리포트 초안이
            생성됩니다.
          </p>
        </section>
      ) : null}
    </main>
  );
}
