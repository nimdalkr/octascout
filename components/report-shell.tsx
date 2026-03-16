import { SectionCard } from "@/components/section-card";
import { SerpSection } from "@/components/serp-section";
import type { CompetitorReportRecord, Confidence, EvidenceItem, SiteType } from "@/lib/types/report";

type RenderableReport = CompetitorReportRecord & {
  reportPayload: NonNullable<CompetitorReportRecord["reportPayload"]>;
};

type MenuGroup = {
  title: string;
  items: string[];
};

type OperatingInfo = {
  representatives: string[];
  addresses: string[];
  phones: string[];
  emails: string[];
  businessNumbers: string[];
  bankAccounts: string[];
};

function uniq(items: string[]) {
  return Array.from(new Set(items.map((item) => item.trim()).filter(Boolean)));
}

function asRecord(value: unknown) {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asStringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && Boolean(item.trim())) : [];
}

function asMenuGroups(value: unknown): MenuGroup[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => {
      const record = asRecord(item);
      const title = typeof record.title === "string" ? record.title : "";
      const items = asStringArray(record.items);
      return title && items.length ? { title, items } : null;
    })
    .filter((item): item is MenuGroup => Boolean(item));
}

function siteTypeLabel(siteType: SiteType) {
  switch (siteType) {
    case "corporate_brand":
      return "기업/브랜드 사이트";
    case "agency_service":
      return "에이전시/서비스 사이트";
    case "saas_platform":
      return "SaaS/웹앱";
    case "platform_service":
      return "플랫폼 서비스";
    case "marketplace":
      return "마켓플레이스";
    case "ecommerce_store":
      return "이커머스";
    case "streaming_service":
      return "스트리밍 서비스";
    case "exchange_platform":
      return "거래 플랫폼";
    case "community":
      return "커뮤니티";
    case "content_media":
      return "콘텐츠/미디어";
    case "tool_utility":
      return "툴/유틸리티";
    case "landing_leadgen":
      return "리드 수집 랜딩";
    case "mixed":
      return "혼합형";
    default:
      return "판단 보류";
  }
}

function confidenceLabel(confidence: Confidence) {
  switch (confidence) {
    case "high":
      return "확신도 높음";
    case "medium":
      return "확신도 보통";
    default:
      return "확신도 낮음";
  }
}

function chips(items: string[], empty = "추출된 항목이 없습니다.") {
  if (!items.length) return <p>{empty}</p>;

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

function evidenceList(items: EvidenceItem[], empty = "근거가 충분하지 않습니다.") {
  if (!items.length) return <p>{empty}</p>;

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

function summarySentence(report: RenderableReport) {
  const payload = report.reportPayload;
  const details = asRecord(payload.typeSpecific.details);
  const siteCharacter = typeof details.siteCharacter === "string" ? details.siteCharacter : siteTypeLabel(payload.meta.siteType);
  const services = asStringArray(details.serviceLineup);

  if (services.length) {
    return `${payload.meta.siteName}은(는) ${siteCharacter}로 보이며, ${services.slice(0, 4).join(", ")} 중심으로 사이트가 구성되어 있습니다.`;
  }

  return payload.executiveSummary.summary;
}

function sponsorEntities(items: string[]) {
  return items.filter((item) => item.length <= 28 && item.split(/\s+/).length <= 4 && !/[,:;]/.test(item));
}

function operatingInfoFromDetails(details: Record<string, unknown>): OperatingInfo {
  const operatingInfo = asRecord(details.operatingInfo);

  return {
    representatives: asStringArray(operatingInfo.representatives),
    addresses: asStringArray(operatingInfo.addresses),
    phones: asStringArray(operatingInfo.phones),
    emails: asStringArray(operatingInfo.emails),
    businessNumbers: asStringArray(operatingInfo.businessNumbers),
    bankAccounts: asStringArray(operatingInfo.bankAccounts)
  };
}

function operatingInfoRows(info: OperatingInfo) {
  return [
    { label: "대표자", values: info.representatives },
    { label: "주소", values: info.addresses },
    { label: "연락처", values: info.phones },
    { label: "이메일", values: info.emails },
    { label: "사업자번호", values: info.businessNumbers },
    { label: "후원/계좌", values: info.bankAccounts }
  ].filter((row) => row.values.length);
}

function seoFoundationLabel(level: RenderableReport["reportPayload"]["seo"]["seoFoundationLevel"]) {
  switch (level) {
    case "strong":
      return "SEO 기반 강함";
    case "moderate":
      return "SEO 기반 보통";
    case "weak":
      return "SEO 기반 약함";
    default:
      return "SEO 기반 불명확";
  }
}

function seoEffortLabel(level: RenderableReport["reportPayload"]["seo"]["seoEffortLevel"]) {
  switch (level) {
    case "very_high":
      return "매우 높음";
    case "high":
      return "높음";
    case "moderate":
      return "보통";
    case "low":
      return "낮음";
    default:
      return "판단 보류";
  }
}

function formatSeoModel(value?: string) {
  if (!value) return "판단 보류";

  return value
    .replace(/_/g, " ")
    .replace("service landing expansion", "서비스 랜딩 확장형")
    .replace("content hub", "콘텐츠 허브형")
    .replace("product seo", "상품 SEO형")
    .replace("marketplace seo", "마켓플레이스 SEO형")
    .replace("news media seo", "뉴스/미디어 SEO형")
    .replace("community seo", "커뮤니티 SEO형")
    .replace("app or platform seo", "플랫폼 SEO형")
    .replace("branded corporate", "브랜드 방어형");
}

function trustRiskLabel(report: RenderableReport, operatingRows: Array<{ label: string; values: string[] }>, sponsors: string[]) {
  const payload = report.reportPayload;
  let score = 0;

  if (payload.trustSignals.certificationsPresent) score += 2;
  if (payload.trustSignals.clientLogosPresent) score += 2;
  if (payload.trustSignals.caseStudiesPresent) score += 1;
  if (payload.trustSignals.metricsPresent) score += 1;
  if (operatingRows.length >= 2) score += 2;
  if (sponsors.length >= 2) score += 2;

  if (score >= 6) return "신뢰도 높음";
  if (score >= 3) return "신뢰도 보통";
  return "추가 확인 필요";
}

function FlowDiagram({ steps }: { steps: string[] }) {
  if (!steps.length) return <p>이용 흐름을 추정할 만한 신호가 충분하지 않습니다.</p>;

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
  const serviceLineup = asStringArray(details.serviceLineup);
  const menuGroups = asMenuGroups(details.menuGroups);
  const topicClusters = asStringArray(asRecord(details.contentStructure).topicClusters);
  const pageTypes = asStringArray(asRecord(details.contentStructure).pageTypes);
  const architectureHighlights = asStringArray(details.architectureHighlights);
  const technicalSeoHighlights = asStringArray(details.technicalSeoHighlights);
  const sponsorCandidates = sponsorEntities(asStringArray(details.sponsorCandidates));
  const cmsSignals = asStringArray(details.cmsSignals);
  const communitySignals = asStringArray(details.communitySignals);
  const userFlow = asStringArray(details.userFlow);
  const operatingRows = operatingInfoRows(operatingInfoFromDetails(details));
  const targetSummary = uniq(payload.audience.primarySegments.map((item) => item.detail));
  const keywordSet = uniq([
    ...payload.keywordMap.nonBrandKeywords,
    ...payload.keywordMap.categoryKeywords,
    ...payload.keywordMap.featureKeywords
  ]).slice(0, 16);
  const actionSet = uniq([
    payload.conversion.primaryCta.text,
    ...payload.conversion.secondaryCtas.map((item) => item.text),
    ...serviceLineup
  ]).slice(0, 12);
  const structureGroups = menuGroups.length ? menuGroups : [{ title: "주요 메뉴", items: payload.informationArchitecture.mainNavigation }];
  const trustLabel = trustRiskLabel(report, operatingRows, sponsorCandidates);

  return (
    <main className="space-y-6">
      <section className="panel px-6 py-8 md:px-8">
        <div className="flex flex-wrap items-center gap-3">
          <span className="eyebrow">{siteTypeLabel(payload.meta.siteType)}</span>
          <span className="badge">{confidenceLabel(payload.meta.confidence)}</span>
          <span className="badge">{payload.meta.pagesCrawled}개 페이지 수집</span>
        </div>

        <h1 className="mt-4 text-3xl font-semibold md:text-5xl">{payload.meta.siteName}</h1>
        <p className="mt-4 max-w-4xl text-base leading-7 text-[var(--muted)]">{summarySentence(report)}</p>

        <div className="mt-6 grid gap-3 md:grid-cols-4">
          <div className="rounded-[18px] border border-[var(--border)] bg-white/60 p-4">
            <div className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">사이트 타입</div>
            <div className="mt-2 text-sm text-[var(--text)]">{siteTypeLabel(payload.meta.siteType)}</div>
          </div>
          <div className="rounded-[18px] border border-[var(--border)] bg-white/60 p-4">
            <div className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">비즈니스 모델</div>
            <div className="mt-2 text-sm text-[var(--text)]">{payload.siteIdentity.businessModel}</div>
          </div>
          <div className="rounded-[18px] border border-[var(--border)] bg-white/60 p-4">
            <div className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">핵심 서비스</div>
            <div className="mt-2 text-sm text-[var(--text)]">{payload.coreOffer.primaryOffer}</div>
          </div>
          <div className="rounded-[18px] border border-[var(--border)] bg-white/60 p-4">
            <div className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">대표 행동</div>
            <div className="mt-2 text-sm text-[var(--text)]">{payload.conversion.primaryCta.text}</div>
          </div>
        </div>
      </section>

      <section className="grid-cards">
        <SectionCard title="1. 이 사이트는 무엇을 하는 사이트인가">
          <p>{summarySentence(report)}</p>
          <p className="mt-3">
            사이트 성격: {siteTypeLabel(payload.meta.siteType)}
            <br />
            비즈니스 모델: {payload.siteIdentity.businessModel}
            <br />
            핵심 목적: {payload.siteIdentity.mainPurpose}
          </p>
        </SectionCard>

        <SectionCard title="핵심 서비스는 무엇인가">
          <p>{payload.coreOffer.primaryOffer}</p>
          <div className="mt-4">{chips(serviceLineup.length ? serviceLineup : payload.coreOffer.offerCategories, "핵심 서비스 후보가 충분히 정리되지 않았습니다.")}</div>
        </SectionCard>
      </section>

      <section className="panel px-6 py-8 md:px-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold">2. 이 사이트의 핵심 키워드는 무엇인가</h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--muted)]">
              메뉴, 헤딩, 랜딩 구조, 반복 노출 문구를 기준으로 핵심 키워드를 정리했습니다.
            </p>
          </div>
          <span className="badge">{keywordSet.length}개 키워드</span>
        </div>

        <div className="mt-6">{chips(keywordSet, "핵심 키워드가 충분히 정리되지 않았습니다.")}</div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <SectionCard title="카테고리/주제 키워드">{chips(payload.keywordMap.categoryKeywords, "카테고리 키워드가 제한적입니다.")}</SectionCard>
          <SectionCard title="기능/서비스 키워드">{chips(payload.keywordMap.featureKeywords, "기능 키워드가 제한적입니다.")}</SectionCard>
        </div>
      </section>

      <section className="panel px-6 py-8 md:px-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold">3. 이 사이트에서 어떤 것을 할 수 있는가</h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--muted)]">
              대표 CTA, 보조 CTA, 실제 이용 흐름을 기준으로 사용자가 할 수 있는 행동을 정리했습니다.
            </p>
          </div>
          <span className="badge">{payload.conversion.primaryCta.type}</span>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <SectionCard title="대표 CTA">
            <p>{payload.conversion.primaryCta.text}</p>
            <p className="mt-2">노출 위치: {payload.conversion.primaryCta.placement}</p>
          </SectionCard>
          <SectionCard title="가능한 주요 행동">
            {chips(actionSet, "사용자 행동 후보가 충분하지 않습니다.")}
          </SectionCard>
          <SectionCard title="전환 유도 방식">
            <p>{payload.conversion.ctaPlacementSummary}</p>
          </SectionCard>
        </div>

        <div className="mt-6">
          <FlowDiagram steps={userFlow} />
        </div>
      </section>

      <section className="grid-cards">
        <SectionCard title="4. 이 사이트의 핵심 타겟층은 누구인가">
          <p>{targetSummary.length ? targetSummary.join(", ") : "핵심 타겟층을 충분히 특정할 만한 신호가 아직 부족합니다."}</p>
          <p className="mt-3">{payload.audience.jobToBeDone}</p>
          <div className="mt-4">{chips(targetSummary, "핵심 타겟 신호가 제한적입니다.")}</div>
        </SectionCard>

        <SectionCard title="타겟 관점 요약">
          {evidenceList(payload.audience.primarySegments, "타겟 고객을 설명할 근거가 더 필요합니다.")}
        </SectionCard>
      </section>

      <section className="panel px-6 py-8 md:px-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold">5. 이 사이트는 몇 개의 페이지, 어떤 구조로 이루어져 있는가</h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--muted)]">
              수집된 페이지 수, 메뉴 그룹, 페이지 유형 분포, 내부 구조를 기준으로 사이트 구조를 정리했습니다.
            </p>
          </div>
          <span className="badge">{payload.meta.pagesCrawled}개 페이지</span>
        </div>

        <div className="report-structure-grid mt-6">
          {structureGroups.map((group, index) => (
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
          ))}
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <SectionCard title="페이지 유형 분포">{chips(pageTypes, "페이지 유형 분포가 충분히 정리되지 않았습니다.")}</SectionCard>
          <SectionCard title="토픽 클러스터">{chips(topicClusters, "토픽 클러스터가 제한적입니다.")}</SectionCard>
          <SectionCard title="구조 하이라이트">{chips(architectureHighlights, "사이트 구조 하이라이트가 제한적입니다.")}</SectionCard>
        </div>
      </section>

      <section className="panel px-6 py-8 md:px-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold">6. 이 사이트는 SEO를 위해 어떠한 노력들을 했는가</h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--muted)]">
              이 사이트가 검색 노출에 얼마나 공을 들였는지, 그리고 어떤 방식으로 SEO를 구성했는지 정리했습니다.
            </p>
          </div>
          <span className="badge">{seoFoundationLabel(payload.seo.seoFoundationLevel)}</span>
        </div>

        <div className="mt-6 rounded-[22px] border border-[var(--border)] bg-white/60 p-5">
          <div className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">SEO 상태 요약</div>
          <div className="mt-3 text-sm leading-6 text-[var(--text)]">{payload.seo.seoResultSummary || "SEO 상태 요약이 아직 충분하지 않습니다."}</div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <SectionCard title="SEO 공들인 정도">
            <p>{seoEffortLabel(payload.seo.seoEffortLevel)}</p>
          </SectionCard>
          <SectionCard title="주요 SEO 모델">
            <p>{formatSeoModel(payload.seo.seoStrategyModelPrimary)}</p>
            <div className="mt-3">{chips(payload.seo.seoStrategyModelSecondary || [], "보조 SEO 모델은 아직 뚜렷하지 않습니다.")}</div>
          </SectionCard>
          <SectionCard title="노리는 검색 의도">
            {chips(payload.seo.targetedIntentTypes || [], "검색 의도 커버리지가 제한적입니다.")}
          </SectionCard>
          <SectionCard title="검색 유입 이후 흐름">
            <p>{payload.seo.conversionFromSeoProfile || "검색 유입 이후 전환 흐름은 아직 불명확합니다."}</p>
          </SectionCard>
        </div>

        <div className="mt-6">
          <SectionCard title="어떤 방식으로 SEO를 하고 있는가">
            {chips(payload.seo.howTheyDoSeo || [], "현재 크롤링 범위에서는 SEO 운영 방식이 충분히 드러나지 않았습니다.")}
          </SectionCard>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <SectionCard title="관측된 SEO 작업">{evidenceList(payload.seo.seoActionsTaken || [], "관측된 SEO 작업이 제한적입니다.")}</SectionCard>
          <SectionCard title="현재 상태">{evidenceList(payload.seo.seoObservedResults || [], "현재 SEO 상태를 설명할 신호가 더 필요합니다.")}</SectionCard>
          <SectionCard title="보완 포인트">{evidenceList(payload.seo.seoOpportunities, "보완 포인트는 현재 수집 범위에서 제한적입니다.")}</SectionCard>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <SectionCard title="기술 SEO 하이라이트">{chips(technicalSeoHighlights, "기술 SEO 하이라이트가 제한적입니다.")}</SectionCard>
          <SectionCard title="검색 구조 기본값">
            <p>
              title 패턴: {payload.seo.titlePattern}
              <br />
              meta description: {payload.seo.metaDescriptionUsage}
              <br />
              heading 구조: {payload.seo.headingStructure}
              <br />
              URL 구조: {payload.seo.urlStructure}
            </p>
          </SectionCard>
        </div>
      </section>

      <section className="panel px-6 py-8 md:px-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold">7. 이 사이트의 신뢰도는 어떠한가</h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--muted)]">
              운영 정보, 협력/파트너 신호, 인증/사례, 연락처 노출을 바탕으로 신뢰도를 해석했습니다.
            </p>
          </div>
          <span className="badge">{trustLabel}</span>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <SectionCard title="신뢰도 해석">
            <p>{payload.trustSignals.trustSummary}</p>
            <div className="mt-4">{evidenceList(payload.trustSignals.signals, "신뢰 신호는 현재 제한적으로 확인됩니다.")}</div>
          </SectionCard>

          <SectionCard title="운영 정보">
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
              <p>운영 정보는 현재 수집 범위에서 제한적으로 확인됩니다.</p>
            )}
          </SectionCard>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <SectionCard title="협력/후원/브랜드 노출">
            {chips(sponsorCandidates, "협력사나 후원사로 보이는 신호가 현재는 제한적입니다.")}
          </SectionCard>
          <SectionCard title="CMS / 커뮤니티 흔적">
            {chips(uniq([...cmsSignals, ...communitySignals]), "CMS 또는 커뮤니티 구조 신호가 제한적입니다.")}
          </SectionCard>
        </div>
      </section>

      <SerpSection reportId={report.reportId} />
    </main>
  );
}
