import type { CompetitorAnalysisPayload, Confidence, EvidenceItem, SiteType } from "../../lib/types/report";
import type { AnalysisInput } from "./types";
import { getOctaMemoryArchetype, getOctaMemoryBenchmark, getOctaMemoryDomainOverride } from "./octa-memory";

type TypeSpecificDetails = {
  siteCharacter: string;
  platformSummary: string;
  activityHighlights: string[];
  serviceLineup: string[];
  menuGroups: Array<{ title: string; items: string[] }>;
  contentStructure: {
    topicClusters: string[];
    pageTypes: string[];
  };
  architectureHighlights: string[];
  channelSignals: string[];
  technicalSeoHighlights: string[];
  operatingInfo: {
    representatives: string[];
    addresses: string[];
    phones: string[];
    emails: string[];
    businessNumbers: string[];
    bankAccounts: string[];
  };
  sponsorCandidates: string[];
  cmsSignals: string[];
  communitySignals: string[];
  userFlow: string[];
};

const EXCHANGE_STRONG = /(orderbook|ticker|deposit|withdraw|wallet|staking|trade|trading|btc|eth|xrp|usdt|krw|exchange|crypto|거래|시세|입출금|원화입금|원화출금|지갑|오더북|코인|가상자산)/i;
const STREAMING = /(stream|streaming|watch|episode|series|movie|tv show|membership|plan|join now|watch now|profile|profiles|시청|멤버십|요금제|지금 가입|프로필|콘텐츠)/i;
const PROTOCOL = /(protocol|documentation|docs|developer|developers|sdk|github|roadmap|block explorer|node network|build an agent|agents|agent economy|api|integration|automation)/i;
const MARKETPLACE = /(marketplace|seller|vendor|listing|offer|중개|거래중개)/i;
const JOB_MARKETPLACE =
  /(job|jobs|recruit|recruitment|hire|hiring|resume|applicant|position|career|salary|employer|기업서비스|채용|채용공고|공고등록|입사지원|지원하기|이력서|지원자|구직|인재검색|면접후기|연봉정보)/i;
const TOOL = /(calculator|converter|generator|checker|scanner|utility|tool|tools|계산기|변환기|체커|생성기)/i;
const LANDING = /(request demo|book demo|get started|contact us|문의|상담|도입문의|무료체험|데모)/i;
const COMMUNITY = /(forum|community|discord|telegram|게시판|커뮤니티|가입인사|회원등급|활동후기)/i;
const SERVICE = /(marketing|agency|branding|consulting|video|vr|homepage|website|seo|portfolio|case study|campaign|performance|마케팅|브랜딩|컨설팅|홈페이지|웹사이트|영상|포트폴리오)/i;
const SAAS = /(dashboard|workflow|software|platform|pricing|plan|free trial|product-led|product)/i;
const ECOMMERCE = /(cart|checkout|product|products|collection|store|shop|sale|장바구니|주문|결제|구매|상품)/i;
const COMPANY_AUDIENCE = /(기업|브랜드|병원|의료기관|사업자|담당자|company|brand|hospital|clinic)/i;

function uniq(items: string[]) {
  return Array.from(new Set(items.map((item) => item.trim()).filter(Boolean)));
}

function compact(items: Array<string | null | undefined>) {
  return items.map((item) => (item || "").trim()).filter(Boolean);
}

function evidence(label: string, detail: string, evidenceType: EvidenceItem["evidenceType"], confidence: Confidence): EvidenceItem {
  return { label, detail, evidenceType, confidence, sourcePages: [] };
}

function corpus(input: AnalysisInput) {
  return input.pageSummaries
    .flatMap((page) => [
      page.title,
      page.meta_description,
      page.hero_text,
      ...page.headings,
      ...page.nav_items,
      ...page.section_labels,
      ...page.content_highlights,
      ...page.cta_texts
    ])
    .join(" ");
}

function home(input: AnalysisInput) {
  return input.pageSummaries.find((page) => page.page_type === "home") || input.pageSummaries[0];
}

function pickSiteName(input: AnalysisInput) {
  const title = home(input)?.title || input.targetSite.root_domain;
  return title.split("|")[0]?.trim() || input.targetSite.root_domain;
}

function countMatches(text: string, pattern: RegExp) {
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  return text.match(new RegExp(pattern.source, flags))?.length || 0;
}

function isServiceLabel(value: string) {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 36) return false;
  if (/[.?!]/.test(trimmed)) return false;
  if (trimmed.split(/\s+/).length > 5) return false;
  return true;
}

function countArchetypeSignalMatches(siteType: Exclude<SiteType, "mixed" | "unknown">, combined: string) {
  const archetype = getOctaMemoryArchetype(siteType);
  if (!archetype) return 0;

  const candidates = archetype.core_signals.flatMap((signal) =>
    signal
      .toLowerCase()
      .split("/")
      .map((part) => part.trim())
      .filter(Boolean)
  );

  return uniq(candidates).filter((signal) => combined.includes(signal)).length;
}

function scoreSiteTypes(input: AnalysisInput) {
  const text = corpus(input);
  const nav = input.pageSummaries.flatMap((page) => page.nav_items).join(" ");
  const conversion = input.extractedSignals.conversion_candidates.join(" ");
  const activities = input.extractedSignals.activity_candidates.join(" ");
  const combined = `${text} ${nav} ${conversion} ${activities}`;
  const exchangeSignals = countMatches(combined, EXCHANGE_STRONG);
  const streamingSignals = countMatches(combined, STREAMING);
  const protocolSignals = countMatches(combined, PROTOCOL);
  const serviceSignals = countMatches(combined, SERVICE);
  const jobMarketplaceSignals = countMatches(combined, JOB_MARKETPLACE);
  const ecommerceSignals = countMatches(combined, /(cart|checkout|buy now|add to cart|purchase|order|sale|discount|coupon|delivery|장바구니|주문|결제|구매|할인|쿠폰|배송)/i);
  const communityStructureSignals = countMatches(combined, /(board|bbs|forum|community|club|cafe|member|join|review|volunteer|donation|게시판|커뮤니티|회원|가입|후기|봉사|후원|기부|참여)/i);
  const communityIntentSignals = countMatches(combined, /(가입인사|활동후기|회원등급|정기모임|봉사시간|후원계좌|기부금영수증|후원신청|봉사신청|활동공지|공지사항|자유게시판|멤버십|회원활동)/i);
  const communityMeaningSignals = countMatches(combined, /(봉사|후원|기부|회원|참여|모임|후기|단체|커뮤니티|활동|운영)/i);
  const jobPages = input.pageSummaries.filter((page) => ["job_listing", "company_profile", "employer_service", "resume", "job_content"].includes(page.page_type)).length;
  const productPages = input.pageSummaries.filter((page) => ["product", "category", "pricing"].includes(page.page_type)).length;
  const supportPages = input.pageSummaries.filter((page) => page.primary_topic === "support").length;
  const communityPages = input.pageSummaries.filter((page) => page.primary_topic === "community").length;
  const communitySignalCount = input.extractedSignals.community_signals.length;
  const communityLinkCount = input.extractedSignals.channel_signals.community_links.length;
  const bbsSignalCount = input.extractedSignals.cms_signals.filter((signal) => /bbs|gnuboard/i.test(signal)).length;
  const benchmark = getOctaMemoryBenchmark(input.targetSite.resolved_url);
  const domainOverride = getOctaMemoryDomainOverride(input.targetSite.resolved_url);

  const scores: Record<Exclude<SiteType, "mixed" | "unknown">, number> = {
    exchange_platform: 0,
    streaming_service: 0,
    platform_service: 0,
    marketplace: 0,
    tool_utility: 0,
    landing_leadgen: 0,
    community: 0,
    agency_service: 0,
    corporate_brand: 0,
    ecommerce_store: 0,
    saas_platform: 0,
    content_media: 0
  };
  const scoreKeys = Object.keys(scores) as Array<keyof typeof scores>;

  if (exchangeSignals >= 3) scores.exchange_platform += 12;
  if (exchangeSignals >= 2 && /(login|회원가입|로그인)/i.test(combined)) scores.exchange_platform += 4;
  if (streamingSignals >= 3) scores.streaming_service += 12;
  if (streamingSignals >= 2 && /(login|sign up|join|membership|plan|watch)/i.test(combined)) scores.streaming_service += 6;
  if (protocolSignals >= 2) scores.saas_platform += 9;
  if (protocolSignals >= 2) scores.tool_utility += 3;
  if (MARKETPLACE.test(combined)) scores.marketplace += 7;
  if (jobMarketplaceSignals >= 3) scores.platform_service += 12;
  if (jobPages >= 2) scores.platform_service += 8;
  if (/검색|리스트|목록|지원하기|입사지원|기업서비스|공고등록|인재검색/i.test(combined)) scores.platform_service += 6;
  if (jobMarketplaceSignals >= 3) scores.marketplace += 12;
  if (jobPages >= 2) scores.marketplace += 8;
  if (/기업서비스|공고등록|채용공고 등록|인재검색/i.test(combined)) scores.marketplace += 5;
  if (TOOL.test(combined)) scores.tool_utility += 7;
  if (LANDING.test(combined) && input.pageSummaries.length <= 5) scores.landing_leadgen += 6;
  if (COMMUNITY.test(combined)) scores.community += 5;
  if (communityStructureSignals >= 3) scores.community += 8;
  if (communityStructureSignals >= 5) scores.community += 4;
  if (communityIntentSignals >= 2) scores.community += 10;
  if (communityMeaningSignals >= 5) scores.community += 5;
  if (communityPages >= 2) scores.community += 8;
  if (communitySignalCount >= 2) scores.community += 7;
  if (communityLinkCount >= 1) scores.community += 5;
  if (bbsSignalCount >= 1) scores.community += 8;
  if (/(게시판|가입인사|활동후기|회원등급|클럽|카페)/i.test(combined)) scores.community += 6;
  if (serviceSignals >= 2) scores.agency_service += 11;
  if (/about|company|brand story|회사소개|기업소개|브랜드 소개/i.test(combined)) scores.corporate_brand += 8;
  if (SAAS.test(combined) && /(login|sign up|download|docs|documentation)/i.test(combined)) scores.saas_platform += 4;
  if (ecommerceSignals >= 2) scores.ecommerce_store += 8;
  if (productPages >= 3 && ecommerceSignals >= 1) scores.ecommerce_store += 5;
  if (input.extractedSignals.content_hub_present) scores.content_media += 5;
  for (const key of scoreKeys) {
    const archetypeMatches = countArchetypeSignalMatches(key, combined.toLowerCase());
    if (archetypeMatches >= 3) scores[key] += 5;
    else if (archetypeMatches >= 2) scores[key] += 3;
    else if (archetypeMatches >= 1) scores[key] += 1;
  }
  if (benchmark && benchmark.site_type in scores) scores[benchmark.site_type as keyof typeof scores] += 20;
  if (domainOverride && domainOverride.forced_site_type in scores) scores[domainOverride.forced_site_type as keyof typeof scores] += 24;

  if (protocolSignals >= 2) scores.exchange_platform = Math.max(0, scores.exchange_platform - 7);
  if (serviceSignals >= 2) scores.exchange_platform = Math.max(0, scores.exchange_platform - 5);
  if (serviceSignals >= 2) scores.community = Math.max(0, scores.community - 4);
  if (exchangeSignals >= 2) scores.corporate_brand = Math.max(0, scores.corporate_brand - 4);
  if (streamingSignals >= 3) scores.corporate_brand = Math.max(0, scores.corporate_brand - 6);
  if (streamingSignals >= 3) scores.agency_service = Math.max(0, scores.agency_service - 6);
  if (jobMarketplaceSignals >= 3) scores.corporate_brand = Math.max(0, scores.corporate_brand - 7);
  if (jobMarketplaceSignals >= 3) scores.saas_platform = Math.max(0, scores.saas_platform - 3);
  if (jobMarketplaceSignals >= 3) scores.agency_service = Math.max(0, scores.agency_service - 7);
  if (communityPages >= 2 || communitySignalCount >= 2) scores.corporate_brand = Math.max(0, scores.corporate_brand - 8);
  if (communityPages >= 2 || communitySignalCount >= 2) scores.agency_service = Math.max(0, scores.agency_service - 8);
  if ((communityPages >= 2 || communitySignalCount >= 2 || bbsSignalCount >= 1 || communityStructureSignals >= 3 || communityIntentSignals >= 2) && ecommerceSignals === 0) {
    scores.ecommerce_store = Math.max(0, scores.ecommerce_store - 10);
  }
  if (communityIntentSignals >= 2 && communityMeaningSignals >= 5) {
    scores.ecommerce_store = Math.max(0, scores.ecommerce_store - 8);
  }

  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]) as Array<[Exclude<SiteType, "mixed" | "unknown">, number]>;
  const [topType, topScore] = ranked[0];
  const [, secondScore] = ranked[1];
  let siteType: SiteType = topScore < 3 ? "unknown" : secondScore >= 6 && topScore - secondScore <= 1 ? "mixed" : topType;
  const confidence: Confidence = topScore >= 10 ? "high" : topScore >= 6 ? "medium" : "low";
  if (serviceSignals >= 2 && siteType === "mixed") siteType = "agency_service";
  if (domainOverride?.forced_site_type) siteType = domainOverride.forced_site_type;
  if (supportPages >= Math.max(2, Math.ceil(input.pageSummaries.length * 0.6)) && streamingSignals < 2 && protocolSignals < 2 && exchangeSignals < 2 && jobMarketplaceSignals < 2) {
    siteType = "unknown";
  }

  return {
    siteType,
    confidence,
    rankedScores: ranked,
    exchangeSite: siteType === "exchange_platform",
    jobMarketplace: ["platform_service", "marketplace"].includes(siteType) && jobMarketplaceSignals >= 2,
    protocolSite: protocolSignals >= 2,
    marketingAgency: siteType === "agency_service"
  };
}

function shortlistServices(input: AnalysisInput, siteType: SiteType, marketingAgency: boolean) {
  const activity = uniq(input.extractedSignals.activity_candidates);
  const menu = uniq(input.extractedSignals.menu_candidates);
  const merged = uniq([...activity, ...menu]).filter(isServiceLabel);

  if (siteType === "platform_service") {
    return merged
      .filter((item) => /(채용|공고|지원|이력서|기업서비스|공고등록|인재검색|면접후기|연봉정보|recruit|job|resume|career)/i.test(item))
      .slice(0, 6);
  }

  if (siteType === "streaming_service") {
    return merged
      .filter((item) => /(watch|stream|movie|series|membership|plan|profile|시청|멤버십|요금제|프로필|콘텐츠)/i.test(item))
      .slice(0, 6);
  }

  if (siteType === "marketplace") {
    return merged
      .filter((item) => /(채용|공고|지원|이력서|기업서비스|공고등록|인재검색|면접후기|연봉정보|recruit|job|resume|career)/i.test(item))
      .slice(0, 6);
  }

  if (siteType === "exchange_platform") {
    return merged.filter((item) => /(trade|market|deposit|withdraw|wallet|staking|earn|거래|시세|입출금|지갑|스테이킹)/i.test(item)).slice(0, 6);
  }

  if (siteType === "saas_platform") {
    return merged.filter((item) => /(protocol|apps|agents|docs|api|dashboard|sdk|automation|integration|platform)/i.test(item)).slice(0, 6);
  }

  if (marketingAgency) {
    return merged.filter((item) => /(marketing|branding|consulting|website|homepage|video|vr|seo|portfolio|case study|마케팅|브랜딩|컨설팅|웹사이트|홈페이지|영상|포트폴리오)/i.test(item)).slice(0, 6);
  }

  return merged.slice(0, 6);
}

function inferPrimaryOffer(input: AnalysisInput, siteType: SiteType, protocolSite: boolean, marketingAgency: boolean) {
  const nav = home(input)?.nav_items || [];
  const siteName = pickSiteName(input);
  const serviceLineup = shortlistServices(input, siteType, marketingAgency).filter(
    (item) => item !== siteName && !/(view larger|로그인|회원가입|login|sign up)/i.test(item)
  );

  if (serviceLineup.length) return serviceLineup.slice(0, 4).join(", ");

  const benchmark = getOctaMemoryBenchmark(input.targetSite.resolved_url);
  if (benchmark?.descriptor) return benchmark.descriptor;

  if (siteType === "streaming_service") {
    return uniq(nav.filter((item) => /(watch|stream|movie|series|membership|plan|profile|login|join|시청|멤버십|요금제|프로필|로그인|가입)/i.test(item)))
      .slice(0, 5)
      .join(", ");
  }

  if (siteType === "platform_service" || siteType === "marketplace") {
    return uniq(nav.filter((item) => /(채용|공고|지원|이력서|기업서비스|공고등록|인재검색|recruit|job|resume|career)/i.test(item)))
      .slice(0, 5)
      .join(", ");
  }

  if (siteType === "exchange_platform") {
    return uniq(nav.filter((item) => /(trade|deposit|withdraw|wallet|staking|market|거래|입출금|지갑|시세)/i.test(item))).slice(0, 5).join(", ");
  }

  if (protocolSite && siteType === "saas_platform") {
    return uniq(nav.filter((item) => /(apps|agents|protocol|documentation|build an agent|block explorer|node network)/i.test(item))).slice(0, 5).join(", ");
  }

  return input.extractedSignals.activity_candidates[0] || input.extractedSignals.menu_candidates[0] || pickSiteName(input);
}

function inferSegments(input: AnalysisInput, siteType: SiteType, protocolSite: boolean) {
  const text = corpus(input);
  const segments: string[] = [];

  if (siteType === "streaming_service") segments.push("구독형 스트리밍 이용자", "콘텐츠 탐색 사용자");
  if (siteType === "platform_service") segments.push("구직자", "기업회원", "채용 담당자");
  if (siteType === "marketplace") segments.push("구직자", "기업회원", "채용 담당자");
  if (siteType === "exchange_platform") segments.push("대한민국 개인 투자자", "가상자산 트레이더");
  if (protocolSite && siteType === "saas_platform") segments.push("개발자", "프로토콜 빌더", "앱 또는 에이전트 사용자");
  if (COMPANY_AUDIENCE.test(text)) segments.push("기업 및 브랜드 담당자");
  segments.push(...input.extractedSignals.target_candidates.slice(0, 4));
  if (COMMUNITY.test(text) && !segments.length) segments.push("회원 기반 사용자");

  return uniq(segments);
}

function inferBusinessModel(siteType: SiteType, protocolSite: boolean, marketingAgency: boolean) {
  if (marketingAgency) return "서비스 소개와 문의 유도를 중심으로 한 에이전시형 비즈니스";
  if (protocolSite && siteType === "saas_platform") return "프로토콜 또는 개발자 플랫폼 운영";
  if (siteType === "exchange_platform") return "거래 수수료 기반 플랫폼 운영";
  if (siteType === "streaming_service") return "구독 결제 기반 스트리밍 서비스 운영";
  if (siteType === "platform_service") return "양면 사용자 구조를 가진 플랫폼 서비스 운영";
  if (siteType === "marketplace") return "기업과 구직자를 연결하는 채용 플랫폼 운영";
  if (siteType === "saas_platform") return "소프트웨어 또는 플랫폼 서비스 운영";
  if (siteType === "ecommerce_store") return "상품 판매 중심 커머스 운영";
  if (siteType === "landing_leadgen") return "리드 수집 중심 랜딩 운영";
  if (siteType === "community") return "회원 또는 커뮤니티 중심 운영";
  if (siteType === "content_media") return "콘텐츠 발행 중심 미디어 운영";
  if (siteType === "tool_utility") return "도구 또는 유틸리티 제공";
  return "기업 또는 브랜드 소개 중심 운영";
}

function inferSiteCharacter(siteType: SiteType, protocolSite: boolean, marketingAgency: boolean) {
  if (marketingAgency) return "마케팅 에이전시 또는 서비스 소개 사이트";
  if (protocolSite && siteType === "saas_platform") return "프로토콜 또는 개발자 플랫폼";
  if (siteType === "exchange_platform") return "가상자산 거래 플랫폼";
  if (siteType === "streaming_service") return "스트리밍 또는 구독형 미디어 플랫폼";
  if (siteType === "platform_service") return "플랫폼형 서비스 사이트";
  if (siteType === "marketplace") return "채용 플랫폼 또는 구인구직 마켓플레이스";
  if (siteType === "saas_platform") return "SaaS 또는 웹앱 플랫폼";
  if (siteType === "ecommerce_store") return "쇼핑몰 또는 커머스 사이트";
  if (siteType === "landing_leadgen") return "리드 수집용 랜딩 페이지";
  if (siteType === "community") return "커뮤니티 중심 사이트";
  if (siteType === "content_media") return "콘텐츠 또는 미디어 사이트";
  if (siteType === "tool_utility") return "툴 또는 유틸리티 서비스";
  return "기업 또는 브랜드 사이트";
}

function inferPrimaryCta(input: AnalysisInput, siteType: SiteType) {
  const candidates = uniq([
    ...input.extractedSignals.primary_cta_candidates,
    ...input.extractedSignals.conversion_candidates,
    ...input.extractedSignals.menu_candidates
  ]);
  const benchmark = getOctaMemoryBenchmark(input.targetSite.resolved_url);
  const expectedPrimaryCta = benchmark?.expected_primary_cta?.toLowerCase() || "";
  const benchmarkMatch = candidates.find((item) => {
    if (expectedPrimaryCta === "signup") return /(sign up|register|join|회원가입|가입하기)/i.test(item);
    if (expectedPrimaryCta === "apply") return /(지원하기|입사지원|apply|지원)/i.test(item);
    if (expectedPrimaryCta === "contact") return /(contact|문의|상담|request demo|demo)/i.test(item);
    if (expectedPrimaryCta === "trade") return /(trade|거래하기|start trading)/i.test(item);
    if (expectedPrimaryCta === "book" || expectedPrimaryCta === "view listing") return /(book|reserve|listing|예약|매물 보기|보기)/i.test(item);
    if (expectedPrimaryCta === "buy now") return /(buy now|buy|cart|구매|장바구니)/i.test(item);
    if (expectedPrimaryCta === "read content") return /(read|article|post|콘텐츠 보기|읽기)/i.test(item);
    return false;
  });

  const contactFirst = candidates.find((item) => /(contact|문의|상담|request demo|demo)/i.test(item));
  const tradeFirst = candidates.find((item) => /(trade|거래하기|start trading)/i.test(item));
  const applyFirst = candidates.find((item) => /(지원하기|입사지원|apply|지원)/i.test(item));
  const postJobFirst = candidates.find((item) => /(공고 등록|채용공고 등록|post job|기업서비스)/i.test(item));
  const signupFirst = candidates.find((item) => /(sign up|register|회원가입|가입하기)/i.test(item));
  const loginFirst = candidates.find((item) => /(login|sign in|로그인)/i.test(item));
  const downloadFirst = candidates.find((item) => /(download|get the app|download app|앱 다운로드|다운로드)/i.test(item));
  const watchFirst = candidates.find((item) => /(watch|watch now|시청|지금 시청|watching)/i.test(item));
  const communityJoinFirst = candidates.find((item) => /(가입인사|회원가입|가입하기|join|참여하기|커뮤니티 참여)/i.test(item));
  const first =
    benchmarkMatch ||
    (siteType === "streaming_service"
      ? signupFirst || loginFirst || watchFirst || downloadFirst
      : siteType === "community"
        ? communityJoinFirst || signupFirst || loginFirst || contactFirst
      : siteType === "platform_service" || siteType === "marketplace"
      ? applyFirst || postJobFirst || signupFirst || loginFirst || contactFirst
      : siteType === "corporate_brand"
        ? contactFirst || downloadFirst || signupFirst || loginFirst || tradeFirst
        : tradeFirst || signupFirst || loginFirst || downloadFirst || contactFirst);

  if (first) {
    const type =
      /(watch|watch now|시청|지금 시청|watching)/i.test(first)
        ? "watch"
        : /(지원하기|입사지원|apply|지원)/i.test(first)
        ? "apply"
        : /(공고 등록|채용공고 등록|post job|기업서비스)/i.test(first)
          ? "post_job"
          : /(trade|거래하기|start trading)/i.test(first)
            ? "trade"
            : /(sign up|register|회원가입|가입하기)/i.test(first)
              ? "signup"
              : /(login|sign in|로그인)/i.test(first)
                ? "login"
                : /(download|get the app|download app|앱 다운로드|다운로드)/i.test(first)
                  ? "download"
                  : "contact";

    return { text: first, type, placement: "navigation" };
  }

  if (siteType === "corporate_brand") return { text: "문의하기", type: "contact", placement: "navigation" };
  if (siteType === "streaming_service") return { text: "회원가입", type: "signup", placement: "hero" };
  if (siteType === "community") return { text: "회원가입", type: "signup", placement: "navigation" };
  if (siteType === "platform_service") return { text: "지원하기", type: "apply", placement: "navigation" };
  if (siteType === "marketplace") return { text: "지원하기", type: "apply", placement: "navigation" };
  if (siteType === "saas_platform") return { text: "Get the App", type: "download", placement: "hero" };
  if (siteType === "exchange_platform") return { text: "거래하기", type: "trade", placement: "navigation" };
  return { text: "문의하기", type: "contact", placement: "navigation" };
}

function buildArchitectureHighlights(input: AnalysisInput) {
  const architecture = input.extractedSignals.site_architecture;
  const highlights: string[] = [];

  highlights.push(`총 ${architecture.total_pages}개 페이지, 평균 깊이 ${architecture.average_depth.toFixed(1)}, 최대 깊이 ${architecture.max_depth}`);
  if (architecture.hub_pages.length) highlights.push(`허브 역할 페이지: ${architecture.hub_pages.slice(0, 3).join(", ")}`);
  if (architecture.url_pattern_groups.length) highlights.push(`주요 URL 패턴: ${architecture.url_pattern_groups.slice(0, 4).map((item) => item.pattern).join(", ")}`);
  if (architecture.orphan_candidates.length) highlights.push(`고립 가능 페이지 ${architecture.orphan_candidates.length}개`);

  return highlights;
}

function buildTechnicalSeoHighlights(input: AnalysisInput) {
  const technical = input.extractedSignals.technical_seo;
  const highlights: string[] = [];

  if (technical.robots_txt_present !== null) highlights.push(technical.robots_txt_present ? "robots.txt 확인됨" : "robots.txt 미확인");
  if (technical.sitemap_xml_present !== null) highlights.push(technical.sitemap_xml_present ? "sitemap.xml 확인됨" : "sitemap.xml 미확인");
  if (technical.site_audit_pages) highlights.push(`site-audit-seo 점검 ${technical.site_audit_pages}페이지`);
  if (technical.avg_lighthouse_seo_score !== null) highlights.push(`평균 Lighthouse SEO ${technical.avg_lighthouse_seo_score}점`);
  highlights.push(`JS 렌더링 페이지 ${technical.js_rendered_pages}개`);
  highlights.push(`viewport 메타 적용 페이지 ${technical.viewport_pages}개`);
  highlights.push(`평균 스크립트 수 ${technical.avg_script_count}`);

  return highlights;
}

function inferSeoEffortLevel(input: AnalysisInput): { level: "low" | "moderate" | "high" | "very_high"; score: number } {
  const inventory = input.extractedSignals.page_seo_inventory;
  const content = input.extractedSignals.content_structure;
  const architecture = input.extractedSignals.site_architecture;
  const technical = input.extractedSignals.technical_seo;

  const pageCount = inventory.length || 1;
  const titleCoverage = inventory.filter((page) => page.title).length / pageCount;
  const metaCoverage = inventory.filter((page) => page.meta_description_present).length / pageCount;
  const canonicalCoverage = inventory.filter((page) => page.canonical_present).length / pageCount;
  const structuredCoverage = inventory.filter((page) => page.structured_data_types.length > 0).length / pageCount;

  let score = 0;
  if (titleCoverage >= 0.8) score += 2;
  if (metaCoverage >= 0.8) score += 2;
  if (canonicalCoverage >= 0.6) score += 2;
  if (input.extractedSignals.content_hub_present) score += 4;
  if (content.landing_pages >= 4) score += 4;
  if (architecture.hub_pages.length >= 2) score += 3;
  if (architecture.breadcrumb_present_pages >= 2) score += 2;
  if (structuredCoverage >= 0.25 || input.extractedSignals.structured_data_present) score += 2;
  if (technical.sitemap_xml_present) score += 2;
  if (technical.robots_txt_present) score += 1;
  if (content.topic_clusters.filter((cluster) => cluster.page_count >= 3).length >= 2) score += 4;
  if (input.extractedSignals.channel_signals.blog_present && input.extractedSignals.conversion_signals.conversion_page_count >= 2) score += 4;
  if (content.landing_pages >= 8 || architecture.url_pattern_groups.some((group) => group.count >= 8)) score += 5;

  if (pageCount <= 2) score -= 4;
  if (metaCoverage < 0.4) score -= 3;
  if (content.landing_pages <= 1) score -= 3;
  if (architecture.average_depth <= 1.2 && architecture.internal_link_network_density === "sparse") score -= 4;

  const level = score >= 20 ? "very_high" : score >= 12 ? "high" : score >= 5 ? "moderate" : "low";
  return { level, score };
}

function inferSeoStrategyModels(input: AnalysisInput, siteType: SiteType) {
  const content = input.extractedSignals.content_structure;
  const channel = input.extractedSignals.channel_signals;
  const architecture = input.extractedSignals.site_architecture;
  const pageTypes = content.page_type_distribution;

  let primary = "branded_corporate";
  const secondary: string[] = [];

  if (siteType === "content_media") primary = "news_media_seo";
  else if (siteType === "community") primary = "community_seo";
  else if (siteType === "marketplace" || siteType === "platform_service") primary = "marketplace_seo";
  else if (siteType === "ecommerce_store") primary = "product_seo";
  else if (siteType === "landing_leadgen" || siteType === "agency_service") primary = "service_landing_expansion";
  else if (siteType === "saas_platform" || siteType === "streaming_service" || siteType === "exchange_platform" || siteType === "tool_utility") primary = "app_or_platform_seo";
  else if (content.landing_pages >= 4) primary = "service_landing_expansion";

  if (channel.blog_present || input.extractedSignals.content_hub_present) secondary.push("content_hub");
  if (architecture.url_pattern_groups.some((group) => group.count >= 10) || content.landing_pages >= 10) secondary.push("programmatic_seo");
  if ((pageTypes.category || 0) + (pageTypes.product || 0) >= 4 && !secondary.includes("product_seo") && primary !== "product_seo") secondary.push("product_seo");

  return { primary, secondary: uniq(secondary).slice(0, 2) };
}

function inferSeoIntentTypes(input: AnalysisInput, siteType: SiteType) {
  const content = input.extractedSignals.content_structure;
  const conversion = input.extractedSignals.conversion_signals;
  const intents: string[] = [];

  if (["corporate_brand", "agency_service", "streaming_service"].includes(siteType)) intents.push("brand");
  if (content.landing_pages >= 2 || (content.page_type_distribution.category || 0) >= 2 || (content.page_type_distribution.product || 0) >= 2) intents.push("category");
  if (input.extractedSignals.content_hub_present || input.extractedSignals.channel_signals.blog_present) intents.push("educational");
  if (conversion.conversion_page_count >= 2 || ["ecommerce_store", "marketplace", "exchange_platform"].includes(siteType)) intents.push("transaction");
  if (["community"].includes(siteType)) intents.push("community");
  if (["agency_service", "saas_platform", "corporate_brand"].includes(siteType) && (input.extractedSignals.case_studies_present || content.landing_pages >= 3)) intents.push("problem_solution");
  if (input.pageSummaries.some((page) => page.primary_topic === "support")) intents.push("support");
  if (input.extractedSignals.contact_details.addresses.length) intents.push("local");

  return uniq(intents);
}

function inferSeoConversionProfile(siteType: SiteType, input: AnalysisInput) {
  if (siteType === "ecommerce_store") return "category_to_product_to_purchase";
  if (siteType === "marketplace" || siteType === "platform_service") return "listing_to_detail_to_primary_action";
  if (siteType === "exchange_platform") return "market_to_signup_to_trade";
  if (siteType === "streaming_service") return "landing_to_signup_to_subscription";
  if (siteType === "community") return "topic_to_signup_or_participation";
  if (siteType === "saas_platform") return input.extractedSignals.content_hub_present ? "content_to_signup" : "feature_to_signup";
  if (siteType === "agency_service" || siteType === "landing_leadgen" || siteType === "corporate_brand") return "service_page_to_contact";
  if (siteType === "content_media") return "content_to_return_or_subscription";
  return "search_entry_to_primary_action";
}

function buildSeoExplanation(input: AnalysisInput, siteType: SiteType, primaryModel: string, intents: string[], conversionProfile: string) {
  const lines: string[] = [];

  if (primaryModel === "service_landing_expansion") lines.push("서비스 또는 솔루션 랜딩페이지를 넓혀 검색 유입을 확보하는 구조가 보입니다.");
  if (primaryModel === "content_hub") lines.push("블로그나 리소스 허브를 통해 정보형 검색 유입을 확보하려는 흐름이 보입니다.");
  if (primaryModel === "product_seo") lines.push("상품, 카테고리, 상세페이지 중심으로 상업형 검색을 노리는 구조가 보입니다.");
  if (primaryModel === "marketplace_seo") lines.push("리스트와 상세페이지를 축으로 검색 노출 면적을 넓히는 구조가 보입니다.");
  if (primaryModel === "news_media_seo") lines.push("기사, 카테고리, 최신성 중심의 뉴스형 SEO 구조가 보입니다.");
  if (primaryModel === "community_seo") lines.push("게시글과 주제 페이지를 통해 롱테일 검색 유입을 노리는 구조가 보입니다.");
  if (primaryModel === "app_or_platform_seo") lines.push("기능, 사용 흐름, 가입 또는 실행 페이지로 연결하는 플랫폼형 SEO 구조가 보입니다.");
  if (primaryModel === "branded_corporate") lines.push("브랜드 검색과 신뢰 확보 중심의 기업형 SEO 구조가 보입니다.");

  if (input.extractedSignals.content_hub_present) lines.push("콘텐츠 허브가 있어 정보형 검색 유입을 함께 노리는 것으로 보입니다.");
  if (input.extractedSignals.site_architecture.hub_pages.length >= 2) lines.push("허브 페이지와 내부 링크 구조를 통해 검색 엔진이 사이트 구조를 이해하기 쉽게 만든 흔적이 있습니다.");
  if (intents.length) lines.push(`주요 타깃 검색 의도는 ${intents.join(", ")} 쪽으로 해석됩니다.`);
  lines.push(`검색 유입 이후에는 ${conversionProfile} 흐름으로 전환을 유도하는 구조에 가깝습니다.`);

  if (siteType === "exchange_platform") lines.push("브랜드 키워드뿐 아니라 거래, 시세, 입출금 관련 검색 의도를 함께 노리는 패턴이 보입니다.");
  if (siteType === "saas_platform") lines.push("기능 소개와 가입 전환을 연결하는 SaaS형 검색 구조가 보입니다.");
  if (siteType === "agency_service") lines.push("서비스 소개 페이지와 문의 전환을 연결하는 리드형 SEO 패턴이 보입니다.");

  return uniq(lines).slice(0, 4);
}

function buildTypeSpecificDetails(input: AnalysisInput, siteType: SiteType, protocolSite: boolean, marketingAgency: boolean): TypeSpecificDetails {
  const nav = uniq(home(input)?.nav_items || []);
  const siteName = pickSiteName(input);
  const benchmark = getOctaMemoryBenchmark(input.targetSite.resolved_url);
  const archetype = getOctaMemoryArchetype(siteType);
  const serviceLineup = shortlistServices(input, siteType, marketingAgency).filter(
    (item) => item !== siteName && !/기본중시|marketing korea/i.test(item)
  );
  const topicClusters = input.extractedSignals.content_structure.topic_clusters.map((item) => `${item.topic} (${item.page_count})`).slice(0, 6);
  const pageTypes = Object.entries(input.extractedSignals.content_structure.page_type_distribution)
    .sort((left, right) => right[1] - left[1])
    .map(([name, count]) => `${name} (${count})`)
    .slice(0, 6);
  const memoryPlatformSummary = benchmark?.descriptor || archetype?.description || "";
  const memoryUserFlow = benchmark?.expected_funnel?.length ? benchmark.expected_funnel : archetype?.default_funnel || [];

  return {
    siteCharacter: inferSiteCharacter(siteType, protocolSite, marketingAgency),
    platformSummary:
      memoryPlatformSummary
        ? memoryPlatformSummary
        : protocolSite && siteType === "saas_platform"
        ? "프로토콜 설명, 개발자 문서, 앱 진입 요소가 함께 보이는 플랫폼 구조입니다."
        : siteType === "streaming_service"
          ? "회원가입, 멤버십, 시청 흐름이 중심인 스트리밍 플랫폼 구조입니다."
        : siteType === "platform_service"
          ? "검색, 리스트, 상세, 로그인, 행동 CTA가 함께 보이는 플랫폼 구조입니다."
        : siteType === "marketplace"
          ? "구직자와 기업회원 양쪽 흐름이 함께 보이는 채용 플랫폼 구조입니다."
        : siteType === "exchange_platform"
          ? "거래, 시세, 입출금, 계정 흐름이 함께 보이는 거래 플랫폼 구조입니다."
          : marketingAgency
            ? "서비스 소개, 포트폴리오, 상담 유도 페이지가 결합된 에이전시형 구조입니다."
            : "핵심 소개 페이지와 보조 페이지로 구성된 일반 사이트 구조입니다.",
    activityHighlights: input.extractedSignals.activity_candidates.slice(0, 10),
    serviceLineup,
    menuGroups: [
      { title: "주요 메뉴", items: nav.slice(0, 8) },
      { title: "전환 요소", items: uniq([...input.extractedSignals.primary_cta_candidates, ...input.extractedSignals.conversion_candidates]).slice(0, 8) }
    ].filter((group) => group.items.length > 0),
    contentStructure: {
      topicClusters,
      pageTypes
    },
    architectureHighlights: buildArchitectureHighlights(input),
    channelSignals: input.extractedSignals.channel_signals.traffic_channel_hypotheses.slice(0, 6),
    technicalSeoHighlights: buildTechnicalSeoHighlights(input),
    operatingInfo: {
      representatives: input.extractedSignals.contact_details.representatives,
      addresses: input.extractedSignals.contact_details.addresses,
      phones: input.extractedSignals.contact_details.phones,
      emails: input.extractedSignals.contact_details.emails,
      businessNumbers: input.extractedSignals.contact_details.business_numbers,
      bankAccounts: input.extractedSignals.contact_details.bank_accounts
    },
    sponsorCandidates: input.extractedSignals.sponsor_candidates.slice(0, 10),
    cmsSignals: input.extractedSignals.cms_signals,
    communitySignals: input.extractedSignals.community_signals,
    userFlow:
      memoryUserFlow.length
        ? memoryUserFlow
        : protocolSite && siteType === "saas_platform"
        ? ["프로토콜 이해", "문서 또는 로드맵 확인", "앱 또는 에이전트 진입", "커뮤니티 또는 빌드 참여"]
        : siteType === "streaming_service"
          ? ["랜딩 페이지", "회원가입 또는 로그인", "구독 결제", "콘텐츠 시청"]
        : siteType === "platform_service"
          ? ["리스트 탐색", "로그인 또는 회원가입", "핵심 행동 실행", "결과 확인 또는 관리"]
        : siteType === "marketplace"
          ? ["공고 탐색", "로그인 또는 회원가입", "지원 또는 공고 등록", "결과 확인 또는 지원자 관리"]
        : siteType === "exchange_platform"
          ? ["시장 또는 시세 확인", "로그인 또는 회원가입", "입금 또는 자산 준비", "거래 실행"]
          : marketingAgency
            ? ["서비스 탐색", "포트폴리오 또는 사례 확인", "문의 또는 상담 요청", "프로젝트 진행"]
            : input.extractedSignals.user_flow_signals.slice(0, 5)
  };
}

export function buildHeuristicPayload(input: AnalysisInput): CompetitorAnalysisPayload {
  const siteName = pickSiteName(input);
  const detection = scoreSiteTypes(input);
  const details = buildTypeSpecificDetails(input, detection.siteType, detection.protocolSite, detection.marketingAgency);
  const seoInventory = input.extractedSignals.page_seo_inventory;
  const technicalSeo = input.extractedSignals.technical_seo;
  const titleCount = seoInventory.filter((page) => page.title).length;
  const metaCount = seoInventory.filter((page) => page.meta_description_present).length;
  const canonicalCount = seoInventory.filter((page) => page.canonical_present).length;
  const headingCount = seoInventory.filter((page) => page.h1_count + page.h2_count > 0).length;
  const primaryOffer = inferPrimaryOffer(input, detection.siteType, detection.protocolSite, detection.marketingAgency);
  const primaryCta = inferPrimaryCta(input, detection.siteType);
  const audienceSegments = inferSegments(input, detection.siteType, detection.protocolSite);
  const businessModel = inferBusinessModel(detection.siteType, detection.protocolSite, detection.marketingAgency);
  const homepage = home(input);
  const headline = compact([homepage?.hero_text, ...(homepage?.headings || []), homepage?.title, siteName])[0] || siteName;
  const subheadline = compact([homepage?.meta_description, ...(homepage?.content_highlights || [])]).find((item) => item !== headline) || "";
  const seoEffort = inferSeoEffortLevel(input);
  const seoModels = inferSeoStrategyModels(input, detection.siteType);
  const seoIntentTypes = inferSeoIntentTypes(input, detection.siteType);
  const seoConversionProfile = inferSeoConversionProfile(detection.siteType, input);
  const seoHowTheyDoIt = buildSeoExplanation(input, detection.siteType, seoModels.primary, seoIntentTypes, seoConversionProfile);

  return {
    meta: {
      siteName,
      url: input.targetSite.resolved_url,
      siteType: detection.siteType,
      analysisDate: new Date().toISOString(),
      pagesCrawled: input.pageSummaries.length,
      confidence: detection.confidence
    },
    classification: {
      siteTypeCandidates: detection.rankedScores.slice(0, 4).map(([siteType, score], index) => ({
        siteType,
        score,
        confidence: index === 0 ? detection.confidence : score >= 8 ? "medium" : "low"
      })),
      pageTypeSummary: Object.entries(input.extractedSignals.content_structure.page_type_distribution)
        .sort((left, right) => right[1] - left[1])
        .map(([pageType, count]) => ({ pageType, count }))
        .slice(0, 6)
    },
    executiveSummary: {
      summary: `${siteName}는 ${details.siteCharacter}로 보이며, 핵심 서비스는 ${primaryOffer || siteName}입니다.`,
      businessModel,
      primaryConversionGoal: primaryCta.text,
      topFindings: [
        evidence("사이트 타입", details.siteCharacter, "derived", detection.confidence),
        evidence("핵심 서비스", primaryOffer || siteName, "observed", "medium"),
        evidence("주요 전환 흐름", details.userFlow.join(" → "), "derived", "medium")
      ]
    },
    siteIdentity: {
      siteCategory: details.siteCharacter,
      businessModel,
      mainPurpose:
        detection.protocolSite && detection.siteType === "saas_platform"
          ? "프로토콜 이해와 앱 생태계 진입을 유도하는 것이 핵심 목적입니다."
          : detection.siteType === "streaming_service"
            ? "회원가입과 구독 결제를 거쳐 콘텐츠 시청으로 이어지게 하는 것이 핵심 목적입니다."
          : detection.siteType === "platform_service"
            ? "리스트 탐색과 로그인 이후 핵심 사용자 행동으로 이어지게 하는 것이 핵심 목적입니다."
          : detection.siteType === "marketplace"
            ? "공고 탐색과 입사지원 또는 기업 공고 등록으로 이어지게 하는 것이 핵심 목적입니다."
          : detection.siteType === "exchange_platform"
            ? "회원가입과 자산 준비를 거쳐 실제 거래로 이어지게 하는 것이 핵심 목적입니다."
            : detection.marketingAgency
              ? "서비스 이해와 포트폴리오 확인 뒤 문의 또는 상담으로 연결하는 것이 핵심 목적입니다."
              : "사이트의 핵심 정보를 전달하고 다음 행동으로 연결하는 것이 목적입니다.",
      positioningSummary: subheadline || headline
    },
    coreOffer: {
      primaryOffer: primaryOffer || siteName,
      secondaryOffers: details.serviceLineup.slice(1, 5),
      offerCategories: uniq([...details.serviceLineup, ...input.extractedSignals.activity_candidates, ...input.extractedSignals.menu_candidates]).slice(0, 10),
      pricingVisible: input.extractedSignals.pricing_visible,
      offerClarity: details.serviceLineup.length >= 3 ? "clear" : details.serviceLineup.length >= 1 ? "moderate" : "unclear"
    },
    messaging: {
      headline,
      subheadline,
      valuePropositions: subheadline ? [evidence("메인 카피", subheadline, "observed", "medium")] : [],
      differentiators:
        detection.protocolSite && detection.siteType === "saas_platform"
          ? [evidence("개발자 구조", "Protocol, Apps, Agents, Docs 흐름이 함께 보입니다.", "derived", "high")]
          : detection.siteType === "streaming_service"
            ? [evidence("구독 구조", "멤버십, 로그인, 시청 흐름이 함께 드러납니다.", "derived", "high")]
          : detection.siteType === "platform_service"
            ? [evidence("플랫폼 구조", "검색, 리스트, 상세, 로그인, 행동 CTA가 함께 드러납니다.", "derived", "high")]
          : detection.siteType === "marketplace"
            ? [evidence("플랫폼 구조", "공고 탐색, 기업서비스, 지원 흐름이 함께 드러납니다.", "derived", "high")]
          : detection.exchangeSite
            ? [evidence("거래 구조", "거래, 시세, 입출금, 회원 흐름이 함께 드러납니다.", "derived", "high")]
            : detection.marketingAgency
              ? [evidence("서비스 구조", "서비스 소개와 포트폴리오, 상담 유도 요소가 함께 보입니다.", "derived", "high")]
              : [],
      toneSummary:
        detection.protocolSite && detection.siteType === "saas_platform"
          ? "프로토콜과 개발자 생태계를 설명하는 톤입니다."
          : detection.siteType === "streaming_service"
            ? "구독 전환과 콘텐츠 시청을 동시에 유도하는 톤입니다."
          : detection.siteType === "platform_service"
            ? "사용자 탐색과 행동 전환을 동시에 설계한 플랫폼 톤입니다."
          : detection.siteType === "marketplace"
            ? "구직자 행동과 기업용 기능을 동시에 안내하는 플랫폼 톤입니다."
          : detection.siteType === "exchange_platform"
            ? "거래 실행과 시장 접근성을 강조하는 톤입니다."
            : detection.marketingAgency
              ? "서비스 신뢰와 포트폴리오를 보여주는 소개형 톤입니다."
              : "핵심 정보를 전달하는 일반 소개형 톤입니다."
    },
    audience: {
      primarySegments: (audienceSegments.length ? audienceSegments : ["명확한 주요 타깃 추정 근거가 제한적입니다."]).map((item) =>
        evidence("주요 타깃", item, audienceSegments.length ? "inferred" : "derived", audienceSegments.length ? "medium" : "low")
      ),
      secondarySegments: [],
      painPoints: [],
      jobToBeDone:
        detection.protocolSite && detection.siteType === "saas_platform"
          ? "사용자가 프로토콜 구조를 이해하고 앱 또는 개발 흐름으로 진입하게 합니다."
          : detection.siteType === "streaming_service"
            ? "사용자가 가입과 결제를 마친 뒤 바로 콘텐츠를 시청하게 합니다."
          : detection.siteType === "platform_service"
            ? "사용자가 검색과 상세 탐색 뒤 로그인하고 핵심 행동을 실행하게 합니다."
          : detection.siteType === "marketplace"
            ? "구직자는 공고를 탐색하고 지원하며, 기업은 공고 등록과 지원자 관리를 시작하게 합니다."
          : detection.siteType === "exchange_platform"
            ? "사용자가 계정을 만들고 시세를 확인한 뒤 거래를 실행하게 합니다."
            : detection.marketingAgency
              ? "서비스를 이해하고 적합성을 판단한 뒤 상담 또는 문의를 남기게 합니다."
              : "사용자가 핵심 정보를 이해하고 다음 행동으로 이동하게 합니다."
    },
    conversion: {
      primaryCta,
      secondaryCtas: input.extractedSignals.conversion_candidates
        .filter((item) => item !== primaryCta.text)
        .slice(0, 5)
        .map((item) => ({ text: item, type: "other", placement: "navigation" })),
      ctaPlacementSummary: `${primaryCta.text} 또는 유사한 전환 요소가 상단 메뉴나 첫 화면에서 노출됩니다.`,
      leadCapturePresent: input.extractedSignals.lead_capture_present,
      conversionFlow: details.userFlow.join(" → ")
    },
    informationArchitecture: {
      mainNavigation: homepage?.nav_items || [],
      footerSummary:
        details.operatingInfo.phones.length || details.operatingInfo.emails.length
          ? "푸터 또는 보조 영역에서 연락처와 운영 정보를 확인할 수 있습니다."
          : "푸터 영역의 운영 정보는 제한적으로 확인됩니다.",
      keyPageTypes: uniq(input.pageSummaries.map((page) => page.page_type)),
      homepageSectionOrder: input.extractedSignals.homepage_section_order,
      internalLinkingStyle:
        input.extractedSignals.site_architecture.internal_link_network_density === "dense"
          ? "내부 링크 연결이 촘촘한 편입니다."
          : input.extractedSignals.site_architecture.internal_link_network_density === "moderate"
            ? "핵심 페이지 중심으로 내부 링크가 연결됩니다."
            : "홈페이지와 일부 보조 페이지 중심의 얕은 링크 구조입니다."
    },
    trustSignals: {
      testimonialsPresent: input.extractedSignals.testimonials_present,
      clientLogosPresent: input.extractedSignals.client_logos_present || details.sponsorCandidates.length > 0,
      metricsPresent: input.extractedSignals.metrics_present,
      certificationsPresent: input.extractedSignals.certifications_present,
      caseStudiesPresent: input.extractedSignals.case_studies_present,
      trustSummary: input.extractedSignals.certifications_present
        ? "인증 또는 보안 관련 신호가 보입니다."
        : details.sponsorCandidates.length
          ? "협력사 또는 파트너 언급이 일부 확인됩니다."
          : "강한 신뢰 신호는 제한적으로 확인됩니다.",
      signals: [
        ...(input.extractedSignals.certifications_present ? [evidence("인증 또는 보안", "인증, 실명계좌, 보안 관련 신호가 관찰됩니다.", "observed", "medium")] : []),
        ...(details.sponsorCandidates.length ? [evidence("파트너 또는 협력사", details.sponsorCandidates.slice(0, 4).join(", "), "observed", "medium")] : []),
        ...(!input.extractedSignals.certifications_present && !details.sponsorCandidates.length
          ? [evidence("신뢰 요소", "강한 신뢰 요소는 현재 수집 범위에서 제한적으로 확인됩니다.", "observed", "low")]
          : [])
      ]
    },
    seo: {
      titlePattern: titleCount === seoInventory.length ? "수집된 페이지 대부분에 title 태그가 존재합니다." : "일부 페이지는 title 구조가 약하거나 일관성이 낮습니다.",
      metaDescriptionUsage:
        metaCount / Math.max(seoInventory.length, 1) >= 0.8
          ? "대부분의 페이지에 meta description이 존재합니다."
          : "meta description 적용 범위가 제한적입니다.",
      headingStructure:
        headingCount / Math.max(seoInventory.length, 1) >= 0.6
          ? "heading 구조가 비교적 정리되어 있습니다."
          : "heading 구조가 약하거나 페이지별 편차가 있습니다.",
      urlStructure: input.extractedSignals.cms_signals.length ? "CMS 또는 SPA 흔적이 있는 URL 구조입니다." : "비교적 단순한 URL 구조입니다.",
      contentHubPresent: input.extractedSignals.content_hub_present,
      internalLinkingDepth: input.extractedSignals.site_architecture.internal_link_network_density,
      seoFoundationLevel:
        seoInventory.length >= 10 && metaCount >= 8 && (technicalSeo.avg_lighthouse_seo_score === null || technicalSeo.avg_lighthouse_seo_score >= 85)
          ? "strong"
          : metaCount >= 4
            ? "moderate"
            : "weak",
      seoEffortLevel: seoEffort.level,
      seoStrategyModelPrimary: seoModels.primary,
      seoStrategyModelSecondary: seoModels.secondary,
      targetedIntentTypes: seoIntentTypes,
      conversionFromSeoProfile: seoConversionProfile,
      howTheyDoSeo: seoHowTheyDoIt,
      seoActionsTaken: [
        evidence("title 작성", `${titleCount}/${seoInventory.length || 1}개 페이지에 title 태그가 있습니다.`, "observed", "high"),
        evidence("meta description 작성", `${metaCount}/${seoInventory.length || 1}개 페이지에 meta description이 있습니다.`, "observed", "high"),
        ...(canonicalCount ? [evidence("canonical 사용", `${canonicalCount}/${seoInventory.length || 1}개 페이지에 canonical이 있습니다.`, "observed", "medium")] : []),
        ...(technicalSeo.site_audit_pages
          ? [evidence("SEO 정밀 스캔", `site-audit-seo로 ${technicalSeo.site_audit_pages}개 페이지를 추가 점검했습니다.`, "observed", "high")]
          : [])
      ],
      seoObservedResults: [
        evidence(
          "랜딩 구조 해석 가능성",
          seoInventory.length >= 10 ? "핵심 랜딩 구조를 해석할 수 있을 만큼 페이지가 수집되었습니다." : "페이지 수가 적어 SEO 구조 해석 범위가 제한됩니다.",
          "derived",
          seoInventory.length >= 10 ? "medium" : "low"
        ),
        ...(technicalSeo.avg_lighthouse_seo_score !== null
          ? [evidence("평균 Lighthouse SEO", `${technicalSeo.avg_lighthouse_seo_score}점 수준입니다.`, "observed", technicalSeo.avg_lighthouse_seo_score >= 85 ? "high" : "medium")]
          : []),
        ...(technicalSeo.pages_missing_meta_description
          ? [evidence("메타 설명 누락", `${technicalSeo.pages_missing_meta_description}개 페이지에서 meta description이 비어 있습니다.`, "observed", "medium")]
          : [])
      ],
      seoResultSummary: technicalSeo.site_audit_pages
        ? `site-audit-seo 기준 ${technicalSeo.site_audit_pages}개 페이지를 점검했고, 평균 Lighthouse SEO는 ${technicalSeo.avg_lighthouse_seo_score ?? "미측정"}점입니다.`
        : seoInventory.length >= 10
          ? "기본 SEO 구조를 판단할 수 있을 정도의 페이지가 확보되었습니다."
          : "페이지 수가 적어 SEO 구조를 넓게 판단하기 어렵습니다.",
      seoOpportunities: [
        ...(input.extractedSignals.structured_data_present ? [] : [evidence("구조화 데이터", "Schema markup 신호가 확인되지 않습니다.", "observed", "medium")]),
        ...(canonicalCount ? [] : [evidence("canonical 보완", "canonical 적용 범위가 제한적입니다.", "observed", "medium")]),
        ...(technicalSeo.pages_with_multiple_h1
          ? [evidence("H1 구조", `${technicalSeo.pages_with_multiple_h1}개 페이지에서 H1이 여러 개 발견되었습니다.`, "observed", "medium")]
          : []),
        ...(technicalSeo.total_images_without_alt
          ? [evidence("이미지 alt 보완", `alt가 없는 이미지가 총 ${technicalSeo.total_images_without_alt}개 확인되었습니다.`, "observed", "medium")]
          : [])
      ]
    },
    visualBrand: {
      designTone: detection.protocolSite && detection.siteType === "saas_platform" ? "플랫폼 또는 앱 중심 레이아웃 가능성이 높습니다." : "일반 소개형 레이아웃으로 보입니다.",
      imageryPattern: "이미지와 카드 중심 섹션이 일부 보입니다.",
      colorSummary: "색상 체계는 정적 크롤링만으로는 제한적으로 판단했습니다.",
      layoutDensity: (homepage?.nav_items.length || 0) >= 8 ? "dense" : "balanced",
      designIntent:
        detection.protocolSite && detection.siteType === "saas_platform"
          ? "생태계 진입과 탐색을 빠르게 안내하는 구조입니다."
          : detection.siteType === "exchange_platform"
            ? "거래 전환을 빠르게 유도하는 구조입니다."
            : detection.marketingAgency
              ? "서비스 설명과 문의 전환을 연결하는 구조입니다."
              : "핵심 정보를 우선 전달하는 구조입니다."
    },
    keywordMap: {
      brandKeywords: uniq([siteName, ...input.targetSite.root_domain.split(".")]).slice(0, 5),
      nonBrandKeywords: input.extractedSignals.keyword_candidates.slice(0, 10),
      categoryKeywords: input.extractedSignals.menu_candidates.slice(0, 10),
      problemKeywords: [],
      featureKeywords: details.serviceLineup.slice(0, 12),
      intentSummary:
        detection.protocolSite && detection.siteType === "saas_platform"
          ? "개발자, 프로토콜, 앱 생태계 진입 의도가 강하게 보입니다."
          : detection.siteType === "exchange_platform"
            ? "거래, 시세, 입출금 중심의 실행 의도가 강하게 보입니다."
            : detection.marketingAgency
              ? "서비스 탐색과 문의 전환 의도가 함께 보입니다."
              : "소개와 전환 의도가 혼합되어 보입니다."
    },
    typeSpecific: {
      siteType: detection.siteType,
      details
    },
    finalInsights: {
      strengths: [
        ...(details.serviceLineup.length ? [evidence("서비스 범위", `${details.serviceLineup.slice(0, 4).join(", ")} 중심의 구조가 드러납니다.`, "observed", "high")] : []),
        ...(detection.protocolSite && detection.siteType === "saas_platform"
          ? [evidence("플랫폼 구조", "Protocol, Apps, Agents, Docs 흐름이 분리되어 있습니다.", "derived", "high")]
          : []),
        ...(detection.exchangeSite ? [evidence("거래 흐름", "거래, 시세, 입출금 흐름이 명확하게 드러납니다.", "derived", "high")] : [])
      ].slice(0, 4),
      weakSpots: [
        ...(input.extractedSignals.structured_data_present ? [] : [evidence("구조화 데이터 부족", "Schema markup 신호가 확인되지 않습니다.", "observed", "medium")]),
        ...(input.extractedSignals.client_logos_present || input.extractedSignals.case_studies_present ? [] : [evidence("신뢰 레이어 부족", "강한 고객 증거 또는 사례 노출은 제한적입니다.", "observed", "medium")])
      ].slice(0, 5),
      differentiationSignal: details.platformSummary,
      openQuestions: [
        detection.protocolSite && detection.siteType === "saas_platform"
          ? "하위 문서와 실제 앱 진입 구조가 더 깊은 페이지에서 어떻게 이어지는가?"
          : "주요 전환을 더 강하게 보여주는 CTA가 별도 랜딩에서 어떻게 구성되어 있는가?",
        "SEO 구조를 보기 위한 핵심 랜딩 페이지가 충분히 확보되었는가?"
      ]
    }
  };
}
