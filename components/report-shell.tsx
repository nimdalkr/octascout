import { SectionCard } from "@/components/section-card";
import { SerpSection } from "@/components/serp-section";
import type { CompetitorReportRecord, EvidenceItem, SiteType } from "@/lib/types/report";

type RenderableReport = CompetitorReportRecord & {
  reportPayload: NonNullable<CompetitorReportRecord["reportPayload"]>;
};

type MenuGroup = {
  title: string;
  items: string[];
};

type OperatingInfo = {
  representatives?: string[];
  addresses?: string[];
  phones?: string[];
  emails?: string[];
  businessNumbers?: string[];
  bankAccounts?: string[];
};

function uniq(items: string[]) {
  return Array.from(new Set(items.filter(Boolean)));
}

function siteTypeLabel(siteType: SiteType) {
  switch (siteType) {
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
    default:
      return "판단 보류";
  }
}

function confidenceLabel(confidence: string) {
  switch (confidence) {
    case "high":
      return "근거 높음";
    case "medium":
      return "근거 보통";
    default:
      return "근거 낮음";
  }
}

function chips(items: string[], empty = "추출된 항목이 없습니다.") {
  if (!items.length) {
    return <p>{empty}</p>;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <span
          key={item}
          className="rounded-full border border-[var(--border)] bg-[var(--panel-strong)] px-3 py-1 text-xs text-[var(--text)]"
        >
          {item}
        </span>
      ))}
    </div>
  );
}

function evidenceList(items: EvidenceItem[], empty = "확인된 근거가 충분하지 않습니다.") {
  if (!items.length) {
    return <p>{empty}</p>;
  }

  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={`${item.label}-${item.detail}`}>
          <div className="font-medium text-[var(--text)]">{item.label}</div>
          <div>{item.detail}</div>
        </li>
      ))}
    </ul>
  );
}

function asRecord(value: unknown) {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asStringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && Boolean(item.trim())) : [];
}

function asMenuGroups(value: unknown): MenuGroup[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      const record = asRecord(item);
      const title = typeof record.title === "string" ? record.title : "";
      const items = asStringArray(record.items);

      if (!title || !items.length) {
        return null;
      }

      return { title, items };
    })
    .filter((item): item is MenuGroup => Boolean(item));
}

function operatingInfoFromDetails(details: Record<string, unknown>) {
  const operatingInfo = asRecord(details.operatingInfo);

  return {
    representatives: asStringArray(operatingInfo.representatives),
    addresses: asStringArray(operatingInfo.addresses),
    phones: asStringArray(operatingInfo.phones),
    emails: asStringArray(operatingInfo.emails),
    businessNumbers: asStringArray(operatingInfo.businessNumbers),
    bankAccounts: asStringArray(operatingInfo.bankAccounts)
  } satisfies OperatingInfo;
}

function summarySentence(report: RenderableReport) {
  const payload = report.reportPayload;
  const details = asRecord(payload.typeSpecific.details);
  const siteCharacter = typeof details.siteCharacter === "string" ? details.siteCharacter : "";
  const activityHighlights = asStringArray(details.activityHighlights);

  if (siteCharacter && activityHighlights.length) {
    return `${payload.meta.siteName}는 ${siteCharacter}로 보이며, ${activityHighlights.slice(0, 4).join(", ")} 활동을 중심으로 운영됩니다.`;
  }

  if (siteCharacter) {
    return `${payload.meta.siteName}는 ${siteCharacter}로 보입니다.`;
  }

  return payload.executiveSummary.summary;
}

function targetSummary(report: RenderableReport) {
  const segments = report.reportPayload.audience.primarySegments.map((item) => item.detail);
  return segments.length ? uniq(segments).join(", ") : "명확한 주요 타깃을 단정하기에는 근거가 제한적입니다.";
}

function operatingInfoRows(info: OperatingInfo) {
  return [
    { label: "대표자", values: info.representatives || [] },
    { label: "주소", values: info.addresses || [] },
    { label: "연락처", values: info.phones || [] },
    { label: "이메일", values: info.emails || [] },
    { label: "사업자번호", values: info.businessNumbers || [] },
    { label: "후원 계좌", values: info.bankAccounts || [] }
  ].filter((row) => row.values.length);
}

function structureSummary(menuGroups: MenuGroup[], navigation: string[]) {
  if (menuGroups.length >= 4) {
    return `${menuGroups.map((group) => group.title).join(", ")} 중심으로 메뉴가 구성된 구조로 보입니다.`;
  }

  if (navigation.length >= 4) {
    return `상단 메뉴는 ${navigation.slice(0, 4).join(", ")} 흐름으로 구성되어 있습니다.`;
  }

  return "메뉴 구조를 충분히 읽어내기에는 수집된 신호가 제한적입니다.";
}

function buildTechCards(report: RenderableReport, cmsSignals: string[], communitySignals: string[]) {
  const payload = report.reportPayload;

  return [
    {
      title: "CMS / 플랫폼",
      body: cmsSignals.length ? cmsSignals.join(", ") : "명확한 CMS 흔적은 현재 수집 범위에서 제한적입니다."
    },
    {
      title: "SEO 타이틀 구조",
      body: payload.seo.titlePattern
    },
    {
      title: "헤딩 구조",
      body: payload.seo.headingStructure
    },
    {
      title: "URL 구조",
      body: payload.seo.urlStructure
    },
    {
      title: "링크 깊이",
      body: payload.informationArchitecture.internalLinkingStyle
    },
    {
      title: "커뮤니티 신호",
      body: communitySignals.length ? communitySignals.join(", ") : "커뮤니티 구조 신호는 제한적으로 확인됩니다."
    }
  ];
}

function seoFoundationLabel(level: RenderableReport["reportPayload"]["seo"]["seoFoundationLevel"]) {
  switch (level) {
    case "strong":
      return "기초 강함";
    case "moderate":
      return "기초 보통";
    case "weak":
      return "기초 약함";
    default:
      return "기초 판단 중";
  }
}

function FlowDiagram({ steps }: { steps: string[] }) {
  if (!steps.length) {
    return <p>이용 흐름은 명확하게 추정되지 않았습니다.</p>;
  }

  return (
    <div className="report-flow">
      {steps.map((step, index) => (
        <div key={`${step}-${index}`} className="report-flow-row">
          <div className="report-flow-step">
            <div className="report-flow-index">{index + 1}</div>
            <div className="report-flow-label">{step}</div>
          </div>
          {index < steps.length - 1 ? <div className="report-flow-arrow">→</div> : null}
        </div>
      ))}
    </div>
  );
}

export function ReportShell({ report }: { report: RenderableReport }) {
  const payload = report.reportPayload;
  const details = asRecord(payload.typeSpecific.details);
  const activityHighlights = asStringArray(details.activityHighlights);
  const menuGroups = asMenuGroups(details.menuGroups);
  const operatingInfo = operatingInfoFromDetails(details);
  const operatingRows = operatingInfoRows(operatingInfo);
  const sponsorCandidates = asStringArray(details.sponsorCandidates);
  const cmsSignals = asStringArray(details.cmsSignals);
  const communitySignals = asStringArray(details.communitySignals);
  const userFlow = asStringArray(details.userFlow);
  const techCards = buildTechCards(report, cmsSignals, communitySignals);
  const seoActions = payload.seo.seoActionsTaken || [];
  const seoResults = payload.seo.seoObservedResults || [];

  return (
    <main className="space-y-6">
      <section className="panel px-6 py-8 md:px-8">
        <div className="flex flex-wrap items-center gap-3">
          <span className="eyebrow">{siteTypeLabel(payload.meta.siteType)}</span>
          <span className="badge">{confidenceLabel(payload.meta.confidence)}</span>
          <span className="badge">{payload.meta.pagesCrawled}개 페이지</span>
        </div>
        <h1 className="mt-4 text-3xl font-semibold md:text-5xl">{payload.meta.siteName}</h1>
        <p className="mt-4 max-w-4xl text-base leading-7 text-[var(--muted)]">{summarySentence(report)}</p>

        <div className="mt-6 grid gap-3 md:grid-cols-3">
          <div className="rounded-[18px] border border-[var(--border)] bg-white/60 p-4">
            <div className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">핵심 오퍼</div>
            <div className="mt-2 text-sm text-[var(--text)]">{payload.coreOffer.primaryOffer}</div>
          </div>
          <div className="rounded-[18px] border border-[var(--border)] bg-white/60 p-4">
            <div className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">주요 타깃</div>
            <div className="mt-2 text-sm text-[var(--text)]">{targetSummary(report)}</div>
          </div>
          <div className="rounded-[18px] border border-[var(--border)] bg-white/60 p-4">
            <div className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">주요 전환</div>
            <div className="mt-2 text-sm text-[var(--text)]">{payload.conversion.primaryCta.text}</div>
          </div>
        </div>
      </section>

      <section className="grid-cards">
        <SectionCard title="1. 사이트 개요">
          <p>{summarySentence(report)}</p>
          <p className="mt-3">
            URL: {payload.meta.url}
            <br />
            성격: {typeof details.siteCharacter === "string" ? details.siteCharacter : siteTypeLabel(payload.meta.siteType)}
            <br />
            목적: {payload.siteIdentity.mainPurpose}
          </p>
          <div className="mt-4">{chips(activityHighlights.length ? activityHighlights : payload.coreOffer.offerCategories)}</div>
        </SectionCard>

        <SectionCard title="2. 핵심 상품/서비스">
          <p>{payload.coreOffer.primaryOffer}</p>
          <div className="mt-4">{chips(payload.coreOffer.offerCategories, "핵심 상품/서비스 범주가 충분히 추출되지 않았습니다.")}</div>
        </SectionCard>

        <SectionCard title="3. 핵심 키워드">
          <div>{chips(payload.keywordMap.nonBrandKeywords, "핵심 키워드가 충분히 추출되지 않았습니다.")}</div>
          <p className="mt-4">{payload.keywordMap.intentSummary}</p>
        </SectionCard>

        <SectionCard title="4. 누구를 대상으로 하나">
          <p>{targetSummary(report)}</p>
          <div className="mt-4">{chips(payload.audience.primarySegments.map((item) => item.detail))}</div>
        </SectionCard>
      </section>

      <section className="panel px-6 py-8 md:px-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold">5. 사이트 구조</h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--muted)]">
              {structureSummary(menuGroups, payload.informationArchitecture.mainNavigation)}
            </p>
          </div>
          <span className="badge">{menuGroups.length || payload.informationArchitecture.mainNavigation.length}개 구조 신호</span>
        </div>

        <div className="report-structure-grid mt-6">
          {(menuGroups.length ? menuGroups : [{ title: "상단 메뉴", items: payload.informationArchitecture.mainNavigation }]).map(
            (group, index) => (
              <article key={group.title} className="report-structure-card">
                <div className="report-structure-head">
                  <div className="report-structure-index">{index + 1}</div>
                  <div>
                    <h3 className="font-semibold text-[var(--text)]">{group.title}</h3>
                    <p className="mt-1 text-xs text-[var(--muted)]">{group.items.length}개 항목</p>
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  {group.items.map((item) => (
                    <div key={item} className="report-structure-item">
                      {item}
                    </div>
                  ))}
                </div>
              </article>
            )
          )}
        </div>
      </section>

      <section className="grid-cards">
        <SectionCard title="6. 운영 정보">
          {operatingRows.length ? (
            <div className="space-y-3">
              {operatingRows.map((row) => (
                <div key={row.label} className="rounded-2xl border border-[var(--border)] bg-white/60 px-4 py-3">
                  <div className="font-medium text-[var(--text)]">{row.label}</div>
                  <div className="mt-1 text-sm text-[var(--muted)]">{row.values.join(" / ")}</div>
                </div>
              ))}
            </div>
          ) : (
            <p>운영 정보는 현재 수집 범위에서 제한적으로 확인되었습니다.</p>
          )}
        </SectionCard>

        <SectionCard title="7. 협력 및 후원 기관">
          {chips(sponsorCandidates, "협력 또는 후원 기관은 현재 수집 범위에서 뚜렷하게 확인되지 않았습니다.")}
        </SectionCard>
      </section>

      <section className="panel px-6 py-8 md:px-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold">8. 기술적 특징</h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--muted)]">
              텍스트 기준 크롤링으로 확인한 SEO 구조, CMS 흔적, 내부 링크 구조를 기술 카드로 정리했습니다.
            </p>
          </div>
          <span className="badge">{cmsSignals.length ? "CMS 흔적 있음" : "일반 구조"}</span>
        </div>

        <div className="report-tech-grid mt-6">
          {techCards.map((card) => (
            <article key={card.title} className="report-tech-card">
              <div className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">{card.title}</div>
              <div className="mt-3 text-sm leading-6 text-[var(--text)]">{card.body}</div>
            </article>
          ))}
        </div>
      </section>

      <section className="panel px-6 py-8 md:px-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold">SEO 디테일</h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--muted)]">
              이 사이트가 실제로 해둔 on-page SEO 작업과, 현재 구조상 기대되는 검색 상태를 분리해서 정리했습니다.
            </p>
          </div>
          <span className="badge">{seoFoundationLabel(payload.seo.seoFoundationLevel)}</span>
        </div>

        <div className="mt-6 rounded-[22px] border border-[var(--border)] bg-white/60 p-5">
          <div className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">SEO 결과 요약</div>
          <div className="mt-3 text-sm leading-6 text-[var(--text)]">
            {payload.seo.seoResultSummary || "현재 SEO 상태를 요약할 추가 신호가 아직 충분하지 않습니다."}
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <SectionCard title="SEO 작업">
            {evidenceList(seoActions, "명확하게 관찰된 SEO 작업은 제한적입니다.")}
          </SectionCard>
          <SectionCard title="현재 상태">
            {evidenceList(seoResults, "현재 SEO 상태를 설명할 추가 근거가 부족합니다.")}
          </SectionCard>
          <SectionCard title="보완 포인트">
            {evidenceList(payload.seo.seoOpportunities, "보완 포인트는 현재 수집 범위에서 제한적입니다.")}
          </SectionCard>
        </div>
      </section>

      <section className="grid-cards">
        <SectionCard title="9. 이 사이트의 목적">
          <p>{payload.siteIdentity.mainPurpose}</p>
          <p className="mt-3">
            {typeof details.platformSummary === "string" ? details.platformSummary : payload.executiveSummary.businessModel}
          </p>
        </SectionCard>
      </section>

      <section className="panel px-6 py-8 md:px-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold">10. 사이트 이용 흐름</h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--muted)]">
              사이트에서 보이는 가입, 신청, 활동, 후기, 커뮤니티 신호를 기준으로 이용 흐름을 도식화했습니다.
            </p>
          </div>
          <span className="badge">{userFlow.length || 0}단계</span>
        </div>

        <div className="mt-6">
          <FlowDiagram steps={userFlow} />
        </div>

        <div className="mt-6 rounded-[22px] border border-[var(--border)] bg-white/60 p-4 text-sm leading-6 text-[var(--muted)]">
          {payload.conversion.ctaPlacementSummary}
        </div>
      </section>

      <section className="panel px-6 py-8 md:px-8">
        <h2 className="text-2xl font-semibold">무엇이 보이고, 무엇이 부족한가</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <SectionCard title="장점">{evidenceList(payload.finalInsights.strengths, "강점 신호가 충분히 수집되지 않았습니다.")}</SectionCard>
          <SectionCard title="보완 포인트">{evidenceList(payload.finalInsights.weakSpots, "보완 포인트가 충분히 수집되지 않았습니다.")}</SectionCard>
        </div>
      </section>

      <section className="grid-cards">
        <SectionCard title="신뢰 장치">{evidenceList(payload.trustSignals.signals)}</SectionCard>
        <SectionCard title="SEO 기본 구조">
          <p>
            타이틀 패턴: {payload.seo.titlePattern}
            <br />
            메타디스크립션: {payload.seo.metaDescriptionUsage}
            <br />
            헤딩 구조: {payload.seo.headingStructure}
            <br />
            URL 구조: {payload.seo.urlStructure}
          </p>
        </SectionCard>
      </section>

      <SerpSection reportId={report.reportId} />
    </main>
  );
}
