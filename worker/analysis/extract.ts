import type {
  AnalysisInput,
  ExtractedSignals,
  PageSeoInventoryItem,
  PageSnapshot,
  PageSummary,
  TopicClusterItem,
  UrlPatternGroup
} from "./types";
import { getOctaMemoryFalsePositiveKeywords, getOctaMemoryKnownNoise, isOctaMemoryIgnoredUrl } from "./octa-memory";
import { runSiteAuditSeo, type SiteAuditSeoResult } from "./site-audit-seo";

const STOP_WORDS = new Set([
  "about",
  "and",
  "back",
  "blog",
  "button",
  "careers",
  "close",
  "contact",
  "docs",
  "documentation",
  "footer",
  "for",
  "form",
  "from",
  "github",
  "google",
  "guide",
  "header",
  "help",
  "home",
  "http",
  "https",
  "in",
  "is",
  "learn",
  "login",
  "logout",
  "main",
  "media",
  "menu",
  "more",
  "nav",
  "navigation",
  "news",
  "page",
  "privacy",
  "read",
  "rss",
  "search",
  "services",
  "shop",
  "sign",
  "skip",
  "subscribe",
  "support",
  "terms",
  "that",
  "the",
  "this",
  "toggle",
  "updates",
  "user",
  "useful",
  "with",
  "you"
]);

const UI_NOISE_PATTERN =
  /(toggle navigation|rss|rss feed|search|skip to|close|menu|back to top|home|메인|닫기|문의 검색|toggle|navigation|read more|learn more|this page could not be found|page not found|not found|google admin help|user guide|useful links|subscribe to our blog updates|facebook|twitter|linkedin|instagram|rss 구독|view larger|1px solid|relative; margin|0px auto; padding)/i;
const EXCHANGE_PATTERN =
  /(exchange|crypto|btc|eth|xrp|usdt|krw|ticker|trade|trading|orderbook|deposit|withdraw|wallet|staking|coin|가상자산|암호화폐|거래소|입출금|실시간 시세|원화입금|원화출금)/i;
const AGENCY_PATTERN =
  /(marketing|agency|branding|consulting|portfolio|case study|performance|website|homepage|video|vr|seo|web\/mobile|marketing korea|마케팅|브랜딩|컨설팅|포트폴리오|구축사례|홍보영상|웹사이트|홈페이지)/i;
const SAAS_PATTERN =
  /(platform|protocol|api|dashboard|workflow|automation|integration|developer|developers|docs|documentation|software|sdk|build an agent|agents|roadmap|block explorer|node network)/i;
const ECOMMERCE_PATTERN = /(cart|checkout|product|products|collection|sale|add to cart|buy now|장바구니|주문|결제|구매|할인|배송|쿠폰)/i;
const JOB_PLATFORM_PATTERN =
  /(job|jobs|recruit|recruitment|hire|hiring|resume|applicant|position|career|salary|기업서비스|채용|채용공고|공고등록|입사지원|지원하기|이력서|지원자|구직|인재검색|면접후기|연봉정보)/i;
const COMMUNITY_PATTERN = /(community|forum|discord|telegram|board|게시판|커뮤니티|활동후기|가입인사|회원등급)/i;
const TRUST_PATTERN = /(review|testimonial|partner|client|case study|award|certified|security|compliance|실명계좌|금융위원회|보안|인증|파트너|후기|리뷰|사업자번호|언론보도)/i;
const AUDIENCE_PATTERN = /(기업|브랜드|광고주|병원|쇼핑몰|대학생|직장인|청년|회원|고객|트레이더|개인 투자자|법인회원|developer|builder|구직자|지원자|채용담당자|기업회원)/i;
const CONVERSION_PATTERN = /(contact|demo|trial|download|subscribe|get the app|회원가입|가입하기|문의|상담|구매|주문|신청|다운로드|지원하기|입사지원|공고 등록|채용공고 등록|스크랩|로그인)/i;
const SOCIAL_DOMAIN_PATTERN = /(youtube\.com|youtu\.be|x\.com|twitter\.com|linkedin\.com|instagram\.com|facebook\.com|threads\.net|tiktok\.com)/i;
const COMMUNITY_DOMAIN_PATTERN = /(discord\.gg|discord\.com|t\.me|telegram\.me|open\.kakao\.com|cafe\.naver\.com|band\.us)/i;
const DATE_PATTERN = /\b(20\d{2}[-./]\d{1,2}[-./]\d{1,2}|\d{4}년\s*\d{1,2}월\s*\d{1,2}일)\b/;
const JOB_POSTING_NOISE_PATTERN =
  /(정규직|계약직|인턴|아르바이트|신입|경력|학력|급여|연봉|월급|시급|마감|D-\d+|상세요강|우대사항|지원자격|근무지역|근무시간|채용시|상시채용|즉시지원)/i;
const SUPPORT_OR_LEGAL_PATTERN = /(help|support|faq|legal|terms|privacy|policy|customer support|help center|고객센터|도움말|문의|이용약관|개인정보처리방침)/i;
const STREAMING_PATTERN = /(stream|streaming|watch|episode|series|movie|tv show|membership|plan|join now|watch now|profile|profiles|시청|멤버십|요금제|지금 가입|프로필|콘텐츠)/i;
const OCTA_MEMORY_NOISE_KEYWORDS = new Set(getOctaMemoryFalsePositiveKeywords());

type WeightedCandidate = {
  score: number;
  sourceKinds: Set<string>;
};

function uniq(items: string[]) {
  return Array.from(new Set(items.map((item) => item.trim()).filter(Boolean)));
}

function normalizeText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function normalizePhrase(value: string) {
  const normalized = normalizeText(value).replace(/^[^0-9A-Za-z가-힣/+().,&-]+|[^0-9A-Za-z가-힣/+().,&-]+$/g, "");
  if (!normalized || normalized.length < 2 || normalized.length > 80) return "";
  return normalized;
}

function shouldKeepPhrase(value: string) {
  if (!value) return false;
  const lower = value.toLowerCase();
  if (STOP_WORDS.has(lower)) return false;
  if (OCTA_MEMORY_NOISE_KEYWORDS.has(lower)) return false;
  if (UI_NOISE_PATTERN.test(value)) return false;
  if (/^[\d\s./-]+$/.test(value)) return false;
  return /[A-Za-z가-힣]/.test(value);
}

function isLabelLike(value: string) {
  if (!shouldKeepPhrase(value)) return false;
  if (value.length > 36) return false;
  if (/[.?!]/.test(value)) return false;
  if (/[:;]/.test(value)) return false;
  if (/\d+px|font-weight|max-width|padding|margin|word-break|word-wrap|keep-all/i.test(value)) return false;
  if (value.split(/\s+/).length > 6) return false;
  return true;
}

function isJobPostingNoise(value: string) {
  if (!value) return false;
  if (!JOB_POSTING_NOISE_PATTERN.test(value)) return false;
  return /(채용|공고|지원|경력|학력|급여|연봉|근무)/i.test(value);
}

function isJobMarketplacePage(page: PageSnapshot) {
  return ["job_listing", "company_profile", "employer_service", "resume", "job_content"].includes(page.pageType);
}

function splitPhrases(text: string) {
  return text
    .split(/[|,:/>\n]/)
    .map(normalizePhrase)
    .filter(shouldKeepPhrase);
}

function addWeightedPhrase(store: Map<string, WeightedCandidate>, phrase: string, score: number, sourceKind: string) {
  const normalized = normalizePhrase(phrase);
  if (!shouldKeepPhrase(normalized)) return;
  const existing = store.get(normalized);
  if (existing) {
    existing.score += score;
    existing.sourceKinds.add(sourceKind);
    return;
  }
  store.set(normalized, { score, sourceKinds: new Set([sourceKind]) });
}

function buildContentStore(pages: PageSnapshot[]) {
  const store = new Map<string, WeightedCandidate>();
  for (const page of pages) {
    const contentHighlights = isJobMarketplacePage(page)
      ? page.contentHighlights.filter((item) => !isJobPostingNoise(item)).slice(0, 6)
      : page.contentHighlights;
    const sources: Array<{ items: string[]; score: number; kind: string }> = [
      { items: [page.title], score: page.pageType === "home" ? 10 : 6, kind: "title" },
      { items: [page.metaDescription, page.heroText], score: 7, kind: "summary" },
      { items: page.h1Headings, score: page.pageType === "home" ? 9 : 6, kind: "h1" },
      { items: page.h2Headings, score: 5, kind: "h2" },
      { items: page.sectionLabels, score: 4, kind: "section" },
      { items: contentHighlights, score: isJobMarketplacePage(page) ? 2 : 5, kind: "content" }
    ];

    for (const source of sources) {
      for (const item of source.items) {
        for (const phrase of splitPhrases(item)) {
          addWeightedPhrase(store, phrase, source.score, source.kind);
        }
      }
    }
  }
  return store;
}

function buildMenuStore(pages: PageSnapshot[]) {
  const store = new Map<string, WeightedCandidate>();
  for (const page of pages) {
    for (const item of [...page.navItems, ...page.ctaTexts]) {
      for (const phrase of splitPhrases(item)) {
        addWeightedPhrase(store, phrase, 6, "menu");
      }
    }
  }
  return store;
}

function sortStore(store: Map<string, WeightedCandidate>) {
  return Array.from(store.entries())
    .sort((left, right) => {
      if (right[1].score !== left[1].score) return right[1].score - left[1].score;
      return left[0].length - right[0].length;
    })
    .map(([phrase]) => phrase);
}

function pruneOverlaps(items: string[]) {
  const kept: string[] = [];
  for (const item of items) {
    const duplicated = kept.some((saved) => saved === item || saved.includes(item) || item.includes(saved));
    if (!duplicated) kept.push(item);
  }
  return kept;
}

function tokenizeText(text: string) {
  return normalizeText(text)
    .toLowerCase()
    .split(/[^a-z0-9가-힣+#]+/i)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token) && !UI_NOISE_PATTERN.test(token) && !JOB_POSTING_NOISE_PATTERN.test(token) && !/^\d+$/.test(token));
}

function pagePrimaryTopic(page: PageSnapshot) {
  const haystack = `${page.url} ${page.title} ${page.metaDescription} ${page.heroText}`.toLowerCase();
  if (page.pageType === "job_listing") return "job_listing";
  if (page.pageType === "company_profile") return "company_profile";
  if (page.pageType === "employer_service") return "employer_service";
  if (page.pageType === "resume") return "resume";
  if (page.pageType === "job_content") return "job_content";
  if (page.pageType === "blog" || page.pageType === "resource") return "content";
  if (page.pageType === "pricing") return "pricing";
  if (page.pageType === "product" || page.pageType === "feature") return "product";
  if (page.pageType === "category") return "category";
  if (page.pageType === "about") return "about";
  if (page.pageType === "contact") return "contact";
  if (SUPPORT_OR_LEGAL_PATTERN.test(haystack)) return "support";
  if (STREAMING_PATTERN.test(haystack)) return "streaming";
  if (JOB_PLATFORM_PATTERN.test(haystack)) return "job_marketplace";
  if (EXCHANGE_PATTERN.test(haystack)) return "exchange";
  if (AGENCY_PATTERN.test(haystack)) return "service";
  if (SAAS_PATTERN.test(haystack)) return "platform";
  if (COMMUNITY_PATTERN.test(haystack)) return "community";
  return "landing";
}

function collectPageKeywords(pages: PageSnapshot[]) {
  const documents = pages.map((page) =>
    tokenizeText([page.title, page.metaDescription, page.heroText, ...page.headings, ...page.contentHighlights].join(" "))
  );

  const documentFrequency = new Map<string, number>();
  for (const tokens of documents) {
    for (const token of new Set(tokens)) {
      documentFrequency.set(token, (documentFrequency.get(token) || 0) + 1);
    }
  }

  return pages.map((_, index) => {
    const tf = new Map<string, number>();
    for (const token of documents[index]) {
      tf.set(token, (tf.get(token) || 0) + 1);
    }
    const scored = Array.from(tf.entries())
      .map(([token, count]) => {
        const df = documentFrequency.get(token) || 1;
        const idf = Math.log((pages.length + 1) / df) + 1;
        return { token, score: count * idf };
      })
      .sort((left, right) => right.score - left.score)
      .map((item) => item.token);
    return pruneOverlaps(scored).slice(0, 8);
  });
}

function buildKeywordBuckets(pages: PageSnapshot[]) {
  const contentStore = buildContentStore(pages);
  const menuStore = buildMenuStore(pages);
  const contentSorted = sortStore(contentStore);
  const menuSorted = sortStore(menuStore);
  const contentLabels = contentSorted.filter((item) => isLabelLike(item) && !isJobPostingNoise(item));
  const menuLabels = menuSorted.filter(isLabelLike);

  return {
    keywordCandidates: pruneOverlaps(contentLabels).slice(0, 40),
    menuCandidates: pruneOverlaps(menuLabels).slice(0, 20),
    activityCandidates: pruneOverlaps(
      contentLabels.filter(
        (item) => (JOB_PLATFORM_PATTERN.test(item) || EXCHANGE_PATTERN.test(item) || AGENCY_PATTERN.test(item) || SAAS_PATTERN.test(item) || ECOMMERCE_PATTERN.test(item)) && item.length <= 24
      )
    ).slice(0, 16),
    targetCandidates: pruneOverlaps(contentLabels.filter((item) => AUDIENCE_PATTERN.test(item) && item.length <= 18)).slice(0, 12),
    conversionCandidates: pruneOverlaps(menuLabels.filter((item) => CONVERSION_PATTERN.test(item))).slice(0, 12),
    trustCandidates: pruneOverlaps(contentLabels.filter((item) => TRUST_PATTERN.test(item))).slice(0, 12)
  };
}

function detectTestimonials(pages: PageSnapshot[]) {
  return pages.some((page) => /(testimonial|review|후기|리뷰|고객 후기|이용후기)/i.test(page.visibleText));
}

function detectClientLogos(pages: PageSnapshot[]) {
  return pages.some((page) => /(trusted by|clients|partners|고객사|협력사|파트너)/i.test(page.visibleText));
}

function detectMetrics(pages: PageSnapshot[]) {
  return pages.some((page) => /\b\d{2,}\+|\b\d+%|\b\d+\s?(clients|users|projects|markets|pairs)\b|\d+\s*(명|건|개)/i.test(page.visibleText));
}

function detectCertifications(pages: PageSnapshot[]) {
  return pages.some((page) => /(iso|certified|award|security|compliance|금융위원회|실명계좌|보안|인증|신고 거래소)/i.test(page.visibleText));
}

function detectCaseStudies(pages: PageSnapshot[]) {
  return pages.some((page) => /(case study|portfolio|customer story|성공사례|포트폴리오|구축사례)/i.test(page.visibleText));
}

function detectLeadCapture(pages: PageSnapshot[]) {
  return pages.some((page) => page.formsCount > 0 || /(newsletter|문의하기|상담문의|request demo|회원가입|get the app|download)/i.test(page.html));
}

function detectPricing(pages: PageSnapshot[]) {
  return pages.some((page) => page.pageType === "pricing" || /(가격|요금|수수료|fee|fees|견적|\$\d+|₩\s*\d+)/i.test(page.visibleText));
}

function detectContentHub(pages: PageSnapshot[]) {
  return pages.some((page) => page.pageType === "blog" || page.pageType === "resource" || /(blog|news|guide|resource|academy|research|블로그|뉴스|가이드|리서치)/i.test(page.title));
}

function titlePatterns(pages: PageSnapshot[]) {
  return pages.map((page) => {
    if (page.title.includes("|")) return "pipe";
    if (page.title.includes("-")) return "dash";
    return "plain";
  });
}

function extractMatches(text: string, pattern: RegExp) {
  return Array.from(text.matchAll(pattern)).map((match) => normalizePhrase(match[1] || match[0] || ""));
}

function extractLabeledValues(texts: string[], pattern: RegExp) {
  return uniq(texts.flatMap((text) => extractMatches(text, pattern)).filter(shouldKeepPhrase)).slice(0, 6);
}

function collectSponsors(pages: PageSnapshot[]) {
  const candidates: string[] = [];
  for (const page of pages) {
    const source = [page.visibleText, ...page.contentHighlights, ...page.imageAlts].join(" ");
    if (!/(partner|client|trusted by|customers|협력|파트너|고객사|clients)/i.test(source)) continue;
    const matches = Array.from(
      source.matchAll(/([A-Z][A-Za-z0-9&.\- ]{1,30}(?:Inc|Labs|Group|Corp|Network|Bank)|[가-힣A-Za-z][가-힣A-Za-z0-9&.\- ]{1,28}(?:시청|공사|센터|재단|협회|병원|기업|그룹|법인|은행))/g)
    ).map((match) => normalizePhrase(match[1]));
    candidates.push(...matches);
  }
  return uniq(candidates)
    .filter((item) => isLabelLike(item) && !/(view larger|more more|portfolio|hospital app|video 광고|제품의 가치|병원 이용 편의성)/i.test(item))
    .slice(0, 12);
}

function collectCmsSignals(pages: PageSnapshot[]) {
  const signals: string[] = [];
  const urls = pages.map((page) => page.url).join(" ");
  const html = pages.map((page) => page.html).join(" ");
  if (/\/bbs\/board\.php|\/bbs\/page\.php|\/bbs\/password_lost\.php/i.test(urls)) signals.push("Gnuboard-style BBS routes");
  if (/gnuboard/i.test(html)) signals.push("Gnuboard markup detected");
  if (/_next\/static|__NEXT_DATA__/i.test(html)) signals.push("Next.js or React SPA signal");
  if (/react-root|id="root"|id="__next"/i.test(html)) signals.push("SPA render root detected");
  return uniq(signals);
}

function collectCommunitySignals(pages: PageSnapshot[]) {
  const joined = pages.flatMap((page) => [page.visibleText, ...page.navItems, ...page.headings, page.title]).join(" ");
  const signals: string[] = [];
  const communityPages = pages.filter((page) => /board|forum|community|cafe|club|bbs|게시판|커뮤니티|가입인사/i.test(`${page.url} ${page.title}`)).length;
  const reviewPages = pages.filter((page) => /review|후기|활동후기|가입인사|회원등급/i.test(`${page.url} ${page.title} ${page.visibleText}`)).length;
  if (COMMUNITY_PATTERN.test(joined)) signals.push("Community or forum structure detected");
  if (/(활동후기|이용후기|review|reviews)/i.test(joined)) signals.push("Review or activity log content detected");
  if (/(회원등급|level|rank)/i.test(joined)) signals.push("Membership tier signal detected");
  if (communityPages >= 2) signals.push("Multiple board or community pages detected");
  if (reviewPages >= 2) signals.push("Repeated member-generated content pages detected");
  if (pages.some((page) => page.communityLinks.length > 0)) signals.push("Community outbound links detected");
  return uniq(signals);
}

function collectUserFlowSignals(pages: PageSnapshot[]) {
  const joined = pages.flatMap((page) => [page.visibleText, ...page.navItems, ...page.headings, ...page.sectionLabels, ...page.ctaTexts, page.title]).join(" ");
  const steps: string[] = [];
  if (STREAMING_PATTERN.test(joined)) {
    return ["랜딩 페이지", "회원가입 또는 로그인", "구독 결제", "콘텐츠 시청"];
  }
  if (JOB_PLATFORM_PATTERN.test(joined)) {
    if (/기업서비스|공고등록|채용공고 등록|인재검색|지원자/i.test(joined)) {
      return ["기업가입", "채용공고 등록", "지원자 관리", "채용 진행"];
    }
    return ["공고 탐색", "로그인 또는 회원가입", "지원", "결과 확인"];
  }
  if (EXCHANGE_PATTERN.test(joined)) return ["Market/ticker", "Login/signup", "Fund account", "Trade"];
  if (AGENCY_PATTERN.test(joined)) steps.push("Service exploration", "Portfolio/case review", "Contact or inquiry");
  if (SAAS_PATTERN.test(joined)) steps.push("Platform overview", "Docs or feature review", "Download/signup");
  if (COMMUNITY_PATTERN.test(joined)) steps.push("Content discovery", "Signup", "Community participation");
  return uniq(steps);
}

function buildContactDetails(pages: PageSnapshot[]) {
  const texts = uniq([
    ...pages.map((page) => page.visibleText),
    ...pages.flatMap((page) => page.contentHighlights),
    ...pages.flatMap((page) => page.headings)
  ]);

  return {
    representatives: extractLabeledValues(texts, /(?:대표자|대표이사)\s*[:：]?\s*([가-힣]{2,8})/gi),
    phones: uniq(texts.flatMap((text) => Array.from(text.matchAll(/\b(?:01\d-\d{3,4}-\d{4}|0\d{1,2}-\d{3,4}-\d{4})\b/g)).map((match) => match[0]))).slice(0, 6),
    emails: uniq(texts.flatMap((text) => Array.from(text.matchAll(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi)).map((match) => match[0]))).slice(0, 6),
    addresses: extractLabeledValues(texts, /(?:주소|소재지)\s*[:：]?\s*([가-힣A-Za-z0-9\s\-()]{10,90}?)(?=(?:전화|연락처|대표자|사업자|팩스|이메일|$))/gi),
    business_numbers: uniq(texts.flatMap((text) => Array.from(text.matchAll(/\b\d{3}-\d{2}-\d{5}\b/g)).map((match) => match[0]))).slice(0, 6),
    bank_accounts: uniq(texts.flatMap((text) => Array.from(text.matchAll(/\b(?:국민|신한|우리|하나|기업|농협|카카오뱅크|토스뱅크|부산은행|대구은행|광주은행)\s*[:：]?\s*\d[\d-]{6,20}\b/gi)).map((match) => normalizePhrase(match[0])))).slice(0, 6)
  };
}

function relatedPagesFor(page: PageSnapshot, knownUrls: Set<string>) {
  return uniq(page.links.filter((link) => link.isInternal && knownUrls.has(link.href)).map((link) => link.href)).slice(0, 8);
}

function imageAltCoverage(page: PageSnapshot) {
  return page.imageCount ? Number((page.imageAltCount / page.imageCount).toFixed(2)) : 1;
}

function buildPageSummariesWithKeywords(pages: PageSnapshot[]) {
  const perPageKeywords = collectPageKeywords(pages);
  const knownUrls = new Set(pages.map((page) => page.url));

  return pages.map((page, index) => ({
    page_type: page.pageType,
    url: page.url,
    title: page.title,
    meta_description: page.metaDescription,
    canonical: page.canonical,
    robots_meta: page.metaRobots,
    indexable: page.isIndexable,
    text_length: page.textLength,
    page_depth: page.pageDepth,
    hero_text: page.heroText,
    headings: page.headings.slice(0, 16),
    h1_headings: page.h1Headings.slice(0, 6),
    h2_headings: page.h2Headings.slice(0, 12),
    h3_headings: page.h3Headings.slice(0, 12),
    cta_texts: page.ctaTexts.slice(0, 12),
    nav_items: page.navItems.slice(0, 16),
    section_labels: page.sectionLabels.slice(0, 16),
    content_highlights: page.contentHighlights.slice(0, 18),
    content_type: page.contentType,
    primary_topic: pagePrimaryTopic(page),
    key_terms: perPageKeywords[index],
    internal_link_count: page.internalLinkCount,
    external_link_count: page.externalLinkCount,
    related_pages: relatedPagesFor(page, knownUrls),
    image_count: page.imageCount,
    image_alt_coverage: imageAltCoverage(page),
    structured_data_types: page.structuredDataTypes,
    has_open_graph: page.hasOpenGraph,
    has_twitter_cards: page.hasTwitterCards,
    published_at: page.publishedAt,
    updated_at: page.updatedAt
  } satisfies PageSummary));
}

function buildPageSeoInventory(pages: PageSnapshot[]): PageSeoInventoryItem[] {
  return pages.map((page) => ({
    url: page.url,
    page_type: page.pageType,
    page_depth: page.pageDepth,
    title: page.title,
    meta_description_present: Boolean(page.metaDescription),
    canonical_present: page.hasCanonical,
    robots_meta: page.metaRobots,
    indexable: page.isIndexable,
    text_length: page.textLength,
    h1_count: page.h1Headings.length,
    h2_count: page.h2Headings.length,
    h3_count: page.h3Headings.length,
    internal_link_count: page.internalLinkCount,
    external_link_count: page.externalLinkCount,
    image_count: page.imageCount,
    image_alt_coverage: imageAltCoverage(page),
    structured_data_types: page.structuredDataTypes,
    has_open_graph: page.hasOpenGraph,
    has_twitter_cards: page.hasTwitterCards,
    has_hreflang: page.hreflangUrls.length > 0
  }));
}

function comparableUrl(url: string) {
  try {
    const parsed = new URL(url);
    const pathname = parsed.pathname === "/" ? "/" : parsed.pathname.replace(/\/+$/, "");
    return `${parsed.hostname}${pathname}${parsed.search}`;
  } catch {
    return url;
  }
}

function parseSchemaTypes(value: string | undefined) {
  if (!value) return [];
  return value
    .split(/[;,|]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 8);
}

function mergeSiteAuditInventory(base: PageSeoInventoryItem[], siteAudit: SiteAuditSeoResult | null) {
  if (!siteAudit?.pages.length) return base;

  const auditMap = new Map(siteAudit.pages.map((item) => [comparableUrl(item.url), item]));

  return base.map((page) => {
    const audit = auditMap.get(comparableUrl(page.url));
    if (!audit) return page;

    return {
      ...page,
      status_code: audit.status,
      title: audit.title || page.title,
      meta_description_present: typeof audit.description === "string" ? Boolean(audit.description) : page.meta_description_present,
      canonical_url: audit.canonical || undefined,
      canonical_present: typeof audit.canonical === "string" ? Boolean(audit.canonical) : page.canonical_present,
      h1_count: typeof audit.h1_count === "number" ? audit.h1_count : page.h1_count,
      h2_count: typeof audit.h2_count === "number" ? audit.h2_count : page.h2_count,
      h3_count: typeof audit.h3_count === "number" ? audit.h3_count : page.h3_count,
      internal_link_count: typeof audit.links_inner === "number" ? audit.links_inner : page.internal_link_count,
      external_link_count: typeof audit.links_outer === "number" ? audit.links_outer : page.external_link_count,
      image_count: typeof audit.images === "number" ? audit.images : page.image_count,
      images_without_alt: typeof audit.images_without_alt === "number" ? audit.images_without_alt : page.images_without_alt,
      text_ratio_percent: typeof audit.text_ratio_percent === "number" ? audit.text_ratio_percent : page.text_ratio_percent,
      dom_size: typeof audit.dom_size === "number" ? audit.dom_size : page.dom_size,
      html_size: typeof audit.html_size === "number" ? audit.html_size : page.html_size,
      html_size_rendered: typeof audit.html_size_rendered === "number" ? audit.html_size_rendered : page.html_size_rendered,
      lighthouse_seo_score: typeof audit.lighthouse_scores_seo === "number" ? audit.lighthouse_scores_seo : page.lighthouse_seo_score,
      lighthouse_performance_score:
        typeof audit.lighthouse_scores_performance === "number" ? audit.lighthouse_scores_performance : page.lighthouse_performance_score,
      structured_data_types: audit.schema_types ? parseSchemaTypes(audit.schema_types) : page.structured_data_types
    };
  });
}

function buildTopicClusters(pageSummaries: PageSummary[]): TopicClusterItem[] {
  const groups = new Map<string, { count: number; pages: string[] }>();
  for (const page of pageSummaries) {
    const key = page.primary_topic || "other";
    const current = groups.get(key) || { count: 0, pages: [] };
    current.count += 1;
    current.pages.push(page.url);
    groups.set(key, current);
  }
  return Array.from(groups.entries())
    .sort((left, right) => right[1].count - left[1].count)
    .map(([topic, value]) => ({ topic, page_count: value.count, sample_pages: value.pages.slice(0, 4) }));
}

function buildPageTypeDistribution(pageSummaries: PageSummary[]) {
  return pageSummaries.reduce<Record<string, number>>((accumulator, page) => {
    accumulator[page.page_type] = (accumulator[page.page_type] || 0) + 1;
    return accumulator;
  }, {});
}

function buildUrlPatternGroups(pages: PageSnapshot[]): UrlPatternGroup[] {
  const groups = new Map<string, number>();
  for (const page of pages) {
    try {
      const pathname = new URL(page.url).pathname;
      const segments = pathname.split("/").filter(Boolean);
      const key = segments[0] ? `/${segments[0]}/` : "/";
      groups.set(key, (groups.get(key) || 0) + 1);
    } catch {
      groups.set("/", (groups.get("/") || 0) + 1);
    }
  }
  return Array.from(groups.entries())
    .sort((left, right) => right[1] - left[1])
    .map(([pattern, count]) => ({ pattern, count }));
}

function buildArchitectureSignals(pages: PageSnapshot[]) {
  const knownUrls = new Set(pages.map((page) => page.url));
  const incoming = new Map<string, number>();
  let internalEdges = 0;

  for (const page of pages) {
    for (const link of page.links) {
      if (!link.isInternal || !knownUrls.has(link.href)) continue;
      internalEdges += 1;
      incoming.set(link.href, (incoming.get(link.href) || 0) + 1);
    }
  }

  const orphanCandidates = pages.filter((page) => page.pageDepth > 0 && (incoming.get(page.url) || 0) === 0).map((page) => page.url).slice(0, 10);
  const hubPages = pages
    .map((page) => ({ url: page.url, score: page.internalLinkCount + (incoming.get(page.url) || 0) }))
    .sort((left, right) => right.score - left.score)
    .slice(0, 8)
    .map((page) => page.url);
  const densityBase = pages.length > 1 ? internalEdges / (pages.length * (pages.length - 1)) : 0;
  const density = densityBase >= 0.18 ? "dense" : densityBase >= 0.08 ? "moderate" : "sparse";

  return {
    total_pages: pages.length,
    max_depth: Math.max(...pages.map((page) => page.pageDepth), 0),
    average_depth: Number((pages.reduce((sum, page) => sum + page.pageDepth, 0) / Math.max(pages.length, 1)).toFixed(2)),
    hub_pages: hubPages,
    orphan_candidates: orphanCandidates,
    breadcrumb_present_pages: pages.filter((page) => page.breadcrumbs.length > 0).length,
    url_pattern_groups: buildUrlPatternGroups(pages),
    internal_link_network_density: density
  } as ExtractedSignals["site_architecture"];
}

function buildConversionSignals(pages: PageSnapshot[]) {
  const ctaTexts = uniq(pages.flatMap((page) => page.ctaTexts))
    .filter((item) => !UI_NOISE_PATTERN.test(item) && (!isJobPostingNoise(item) || CONVERSION_PATTERN.test(item)))
    .slice(0, 20);
  const signupLinks = uniq(pages.flatMap((page) => page.signupLinks)).slice(0, 20);
  const pricingLinks = uniq(pages.flatMap((page) => page.priceLinks)).slice(0, 20);
  const appDownloadLinks = uniq(pages.flatMap((page) => page.appDownloadLinks)).slice(0, 20);

  let conversionPageCount = 0;
  let informationalPageCount = 0;
  let hybridPageCount = 0;

  for (const page of pages) {
    const hasConversion = page.ctaTexts.length > 0 || page.formsCount > 0 || page.signupLinks.length > 0 || page.priceLinks.length > 0;
    const hasContent = page.textLength >= 250 || page.contentHighlights.length >= 4;
    if (hasConversion && hasContent) hybridPageCount += 1;
    else if (hasConversion) conversionPageCount += 1;
    else informationalPageCount += 1;
  }

  return {
    cta_texts: ctaTexts,
    signup_links: signupLinks,
    pricing_links: pricingLinks,
    app_download_links: appDownloadLinks,
    forms_present_pages: pages.filter((page) => page.formsCount > 0).length,
    conversion_page_count: conversionPageCount,
    informational_page_count: informationalPageCount,
    hybrid_page_count: hybridPageCount
  };
}

function buildTrustSignalDetails(pages: PageSnapshot[], sponsors: string[]) {
  return {
    customer_proof_pages: pages.filter((page) => /(review|testimonial|후기|고객사|파트너|언론)/i.test(page.visibleText)).length,
    certification_pages: pages.filter((page) => /(security|compliance|certified|실명계좌|금융위원회|보안|인증)/i.test(page.visibleText)).length,
    partner_mentions: sponsors.slice(0, 12),
    company_info_pages: pages.filter((page) => /(사업자번호|대표자|주소|전화|contact|company)/i.test(page.visibleText)).length,
    security_mentions: pages.filter((page) => /(security|보안|2fa|otp|인증)/i.test(page.visibleText)).length,
    compliance_mentions: pages.filter((page) => /(compliance|aml|kyc|규정|특금법|실명계좌)/i.test(page.visibleText)).length
  };
}

function buildChannelSignals(pages: PageSnapshot[], contentHubPresent: boolean) {
  const socialLinks = uniq(pages.flatMap((page) => page.socialLinks)).slice(0, 20);
  const communityLinks = uniq(pages.flatMap((page) => page.communityLinks)).slice(0, 20);
  const newsletterPresent = pages.some((page) => /(newsletter|subscribe|구독|뉴스레터)/i.test(page.visibleText) || /(newsletter|subscribe|구독|뉴스레터)/i.test(page.html));
  const hypotheses: string[] = [];
  if (contentHubPresent) hypotheses.push("SEO/content");
  if (pages.some((page) => page.pageType === "pricing" || page.priceLinks.length > 0) && pages.some((page) => page.formsCount > 0)) hypotheses.push("paid acquisition");
  if (socialLinks.length) hypotheses.push("social");
  if (communityLinks.length) hypotheses.push("community");
  if (pages.some((page) => page.appDownloadLinks.length > 0)) hypotheses.push("app acquisition");
  if (pages.some((page) => SAAS_PATTERN.test(page.visibleText)) && pages.some((page) => page.signupLinks.length > 0 || page.appDownloadLinks.length > 0)) hypotheses.push("product-led");

  return {
    blog_present: contentHubPresent,
    social_links: socialLinks,
    newsletter_present: newsletterPresent,
    community_links: communityLinks,
    video_pages: pages.filter((page) => page.contentType === "video").length,
    traffic_channel_hypotheses: uniq(hypotheses)
  };
}

async function probeUrl(url: string) {
  try {
    const response = await fetch(url, {
      headers: {
        "user-agent": "Mozilla/5.0 OctaScout/1.0",
        "accept-language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7"
      },
      signal: AbortSignal.timeout(8000)
    });
    return response.ok;
  } catch {
    return null;
  }
}

async function buildTechnicalSeo(pages: PageSnapshot[], targetUrl: string, siteAudit: SiteAuditSeoResult | null) {
  let robotsTxtPresent: boolean | null = null;
  let sitemapXmlPresent: boolean | null = null;
  try {
    const base = new URL(targetUrl);
    robotsTxtPresent = await probeUrl(new URL("/robots.txt", base).toString());
    sitemapXmlPresent = await probeUrl(new URL("/sitemap.xml", base).toString());
  } catch {
    robotsTxtPresent = null;
    sitemapXmlPresent = null;
  }

  const auditedPages = siteAudit?.pages || [];
  const lighthouseSeoValues = auditedPages.map((page) => page.lighthouse_scores_seo).filter((value): value is number => typeof value === "number");
  const lighthousePerformanceValues = auditedPages
    .map((page) => page.lighthouse_scores_performance)
    .filter((value): value is number => typeof value === "number");

  return {
    robots_txt_present: robotsTxtPresent,
    sitemap_xml_present: sitemapXmlPresent,
    js_rendered_pages: pages.filter((page) => page.usesJsRendering).length,
    viewport_pages: pages.filter((page) => page.hasViewport).length,
    lazy_image_pages: pages.filter((page) => page.lazyImageCount > 0).length,
    avg_html_size: Math.round(pages.reduce((sum, page) => sum + page.htmlSize, 0) / Math.max(pages.length, 1)),
    avg_script_count: Number((pages.reduce((sum, page) => sum + page.scriptCount, 0) / Math.max(pages.length, 1)).toFixed(1)),
    twitter_meta_present: pages.some((page) => page.hasTwitterCards),
    hreflang_pages: pages.filter((page) => page.hreflangUrls.length > 0).length,
    noindex_pages: pages.filter((page) => !page.isIndexable).length,
    site_audit_pages: auditedPages.length,
    site_audit_version: siteAudit?.version || null,
    avg_lighthouse_seo_score: lighthouseSeoValues.length
      ? Number((lighthouseSeoValues.reduce((sum, value) => sum + value, 0) / lighthouseSeoValues.length).toFixed(1))
      : null,
    avg_lighthouse_performance_score: lighthousePerformanceValues.length
      ? Number((lighthousePerformanceValues.reduce((sum, value) => sum + value, 0) / lighthousePerformanceValues.length).toFixed(1))
      : null,
    pages_missing_meta_description: auditedPages.filter((page) => !page.description).length,
    pages_missing_canonical: auditedPages.filter((page) => !page.canonical).length,
    pages_with_multiple_h1: auditedPages.filter((page) => typeof page.h1_count === "number" && page.h1_count > 1).length,
    total_images_without_alt: auditedPages.reduce((sum, page) => sum + (page.images_without_alt || 0), 0),
    avg_text_ratio_percent: auditedPages.length
      ? Number(
          (
            auditedPages.reduce((sum, page) => sum + (typeof page.text_ratio_percent === "number" ? page.text_ratio_percent : 0), 0) /
            auditedPages.length
          ).toFixed(1)
        )
      : null
  };
}

function isSoft404Page(page: PageSnapshot) {
  const combined = `${page.title} ${page.metaDescription} ${page.visibleText} ${page.contentHighlights.join(" ")}`;
  return UI_NOISE_PATTERN.test(combined) && page.textLength < 1200;
}

function isSupportOrLegalPage(page: PageSnapshot) {
  const combined = `${page.url} ${page.title} ${page.metaDescription} ${page.heroText} ${page.sectionLabels.join(" ")}`;
  return SUPPORT_OR_LEGAL_PATTERN.test(combined) || isOctaMemoryIgnoredUrl(page.url);
}

function filterAnalysisPages(pages: PageSnapshot[]) {
  const withoutSoft404 = pages.filter((page) => !isSoft404Page(page));
  const primaryPages = withoutSoft404.filter((page) => !isSupportOrLegalPage(page));

  if (primaryPages.length >= 2) return primaryPages;
  if (primaryPages.length === 1 && withoutSoft404.length > 1) return primaryPages;
  return withoutSoft404.length ? withoutSoft404 : pages;
}

export function buildPageSummaries(pages: PageSnapshot[]): PageSummary[] {
  return buildPageSummariesWithKeywords(pages);
}

export async function buildExtractedSignals(targetUrl: string, pages: PageSnapshot[], siteAudit: SiteAuditSeoResult | null = null): Promise<ExtractedSignals> {
  const homepage = pages.find((page) => page.pageType === "home") || pages[0];
  const knownNoise = getOctaMemoryKnownNoise(targetUrl);
  const keywords = buildKeywordBuckets(pages);
  const pageSummaries = buildPageSummariesWithKeywords(pages);
  const sponsors = collectSponsors(pages);
  const contentHubPresent = detectContentHub(pages);
  const pageSeoInventory = mergeSiteAuditInventory(buildPageSeoInventory(pages), siteAudit);

  return {
    pricing_visible: detectPricing(pages),
    content_hub_present: contentHubPresent,
    testimonials_present: detectTestimonials(pages),
    client_logos_present: detectClientLogos(pages),
    metrics_present: detectMetrics(pages),
    certifications_present: detectCertifications(pages),
    case_studies_present: detectCaseStudies(pages),
    structured_data_present: pages.some((page) => page.hasStructuredData),
    canonical_present: pages.some((page) => page.hasCanonical),
    open_graph_present: pages.some((page) => page.hasOpenGraph),
    lead_capture_present: detectLeadCapture(pages),
    primary_cta_candidates: uniq(pages.flatMap((page) => page.ctaTexts))
      .filter((item) => !UI_NOISE_PATTERN.test(item) && !knownNoise.some((noise) => item.toLowerCase().includes(noise.toLowerCase())))
      .slice(0, 8),
    homepage_section_order: homepage?.sectionLabels.slice(0, 16) ?? [],
    keyword_candidates: keywords.keywordCandidates,
    title_patterns: titlePatterns(pages),
    url_paths: pages.map((page) => {
      try {
        return new URL(page.url).pathname;
      } catch {
        return page.url;
      }
    }),
    activity_candidates: keywords.activityCandidates,
    target_candidates: keywords.targetCandidates,
    conversion_candidates: keywords.conversionCandidates,
    trust_candidates: keywords.trustCandidates,
    menu_candidates: keywords.menuCandidates,
    sponsor_candidates: sponsors,
    cms_signals: collectCmsSignals(pages),
    community_signals: collectCommunitySignals(pages),
    user_flow_signals: collectUserFlowSignals(pages),
    contact_details: buildContactDetails(pages),
    page_seo_inventory: pageSeoInventory,
    content_structure: {
      topic_clusters: buildTopicClusters(pageSummaries),
      page_type_distribution: buildPageTypeDistribution(pageSummaries),
      average_text_length: Math.round(pages.reduce((sum, page) => sum + page.textLength, 0) / Math.max(pages.length, 1)),
      updated_pages: pages.filter((page) => Boolean(page.updatedAt || page.publishedAt)).length,
      video_pages: pages.filter((page) => page.contentType === "video").length,
      list_pages: pages.filter((page) => page.contentType === "list").length,
      landing_pages: pageSummaries.filter((page) => page.primary_topic === "landing").length
    },
    site_architecture: buildArchitectureSignals(pages),
    conversion_signals: buildConversionSignals(pages),
    trust_signal_details: buildTrustSignalDetails(pages, sponsors),
    channel_signals: buildChannelSignals(pages, contentHubPresent),
    technical_seo: await buildTechnicalSeo(pages, targetUrl, siteAudit)
  };
}

export async function buildAnalysisInput(targetUrl: string, pages: PageSnapshot[]): Promise<AnalysisInput> {
  const analysisPages = filterAnalysisPages(pages);
  const resolvedUrl = analysisPages[0]?.url ?? pages[0]?.url ?? targetUrl;
  const rootDomain = new URL(resolvedUrl).hostname.replace(/^www\./i, "");
  const pageSummaries = buildPageSummaries(analysisPages);
  const siteAudit = await runSiteAuditSeo(resolvedUrl);
  const extractedSignals = await buildExtractedSignals(targetUrl, analysisPages, siteAudit);

  return {
    targetSite: {
      input_url: targetUrl,
      resolved_url: resolvedUrl,
      root_domain: rootDomain
    },
    pageSummaries,
    extractedSignals
  };
}
