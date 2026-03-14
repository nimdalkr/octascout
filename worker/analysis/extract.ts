import type { AnalysisInput, ExtractedSignals, PageSnapshot, PageSummary } from "./types";

const stopWords = new Set([
  "about",
  "after",
  "also",
  "and",
  "are",
  "but",
  "for",
  "from",
  "have",
  "into",
  "more",
  "page",
  "that",
  "their",
  "them",
  "this",
  "with",
  "your"
]);

const noisyPhrasePattern =
  /이용약관|개인정보처리방침|이메일 무단수집거부|조회\s*\d*|page\s*\d+|집합일시|오류안내|^\d{1,4}$|^\d{1,2}:\d{2}$|^\d{1,2}[./-]\d{1,2}$/i;
const utilityPattern =
  /로그인|로그아웃|회원정보|장바구니|주문조회|비밀번호|팝업|공지 팝업|top|home|more/i;
const audiencePattern = /(대학생|직장인|청년|회원|학부모|기업|아동|청소년|지역주민|봉사자|후원자)/i;
const activityPattern =
  /(봉사|후원|기부|캠페인|프로그램|모임|정화|교육|지원|인증|영수증|벽화|it봉사|유기견|김장|환경정화|해외봉사|아동봉사|문화봉사)/i;
const conversionPattern = /(신청|모집|참여|가입|후원|기부|문의|로그인|회원가입|상담|등록)/i;
const trustPattern =
  /(후기|사례|인증|영수증|후원사|협력기관|파트너|부산광역시|진흥원|기업|재단|계좌|사업자번호|주소|대표자)/i;
const menuPattern =
  /(소개|안내|신청|모집|공지|일정|후기|게시판|커뮤니티|후원|기부|문의|가입|로그인|활동|프로그램|봉사|자료|회원등급)/i;
const partnerSuffixPattern =
  /(광역시|시청|진흥원|산업|도서|법인|은행|재단|협회|공사|센터|대학교|학교|병원|기업|그룹)$/;

const canonicalRules: Array<[RegExp, string]> = [
  [/해외\s*봉사/gi, "해외봉사"],
  [/it\s*봉사/gi, "IT봉사"],
  [/유기견(?:\s*보호소)?\s*봉사/gi, "유기견봉사"],
  [/벽화\s*봉사/gi, "벽화봉사"],
  [/김장\s*봉사/gi, "김장봉사"],
  [/환경\s*정화(?:\s*봉사)?/gi, "환경정화"],
  [/봉사\s*시간\s*인증/gi, "봉사시간인증"],
  [/기부\s*금\s*영수증/gi, "기부금영수증"],
  [/회원\s*가입/gi, "회원가입"],
  [/가입\s*인사/gi, "가입인사"],
  [/정기\s*모임/gi, "정기모임"],
  [/활동\s*후기/gi, "활동후기"],
  [/정보\s*공유/gi, "정보공유"],
  [/자유\s*게시판/gi, "자유게시판"],
  [/후원\s*계좌/gi, "후원계좌"],
  [/네이버\s*로그인/gi, "네이버로그인"],
  [/카카오\s*로그인/gi, "카카오로그인"]
];

type WeightedCandidate = {
  score: number;
  sourceKinds: Set<string>;
};

function normalizeText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function uniq(items: string[]) {
  return Array.from(new Set(items.map((item) => normalizeText(item)).filter(Boolean)));
}

function canonicalizeKeyword(value: string) {
  let normalized = normalizeText(value)
    .replace(/^[^0-9A-Za-z가-힣]+|[^0-9A-Za-z가-힣]+$/g, "")
    .replace(/\s+/g, " ");

  for (const [pattern, replacement] of canonicalRules) {
    normalized = normalized.replace(pattern, replacement);
  }

  if (/^it봉사$/i.test(normalized)) {
    normalized = "IT봉사";
  }

  return normalized;
}

function shouldKeepPhrase(phrase: string) {
  if (!phrase || phrase.length < 2 || phrase.length > 48) {
    return false;
  }

  const lower = phrase.toLowerCase();

  if (
    stopWords.has(lower) ||
    noisyPhrasePattern.test(phrase) ||
    utilityPattern.test(phrase) ||
    /^https?:/i.test(lower) ||
    /^\d+$/.test(lower)
  ) {
    return false;
  }

  return /[A-Za-z가-힣]/.test(phrase);
}

function splitPhrases(text: string) {
  return text
    .split(/[,\n|/:·•\-]/)
    .map(canonicalizeKeyword)
    .filter((part) => shouldKeepPhrase(part));
}

function extractPatternPhrases(text: string) {
  const source = canonicalizeKeyword(text);
  const patterns = [
    /[A-Za-z가-힣0-9]{1,12}(?:봉사|후원|기부|모임|정화|인증|영수증|후기|게시판|커뮤니티|로그인|신청|모집|일정|공지|소개)/g,
    /(대학생|직장인|청년|회원|학부모|기업|아동|청소년|지역주민|봉사자|후원자)/g,
    /(네이버로그인|카카오로그인|회원가입|가입인사|정기모임|활동후기|정보공유|자유게시판|후원계좌)/g
  ];

  return uniq(
    patterns.flatMap((pattern) =>
      Array.from(source.matchAll(pattern)).map((match) => canonicalizeKeyword(match[0]))
    )
  ).filter((item) => shouldKeepPhrase(item));
}

function addWeightedPhrase(store: Map<string, WeightedCandidate>, phrase: string, score: number, sourceKind: string) {
  const normalized = canonicalizeKeyword(phrase);

  if (!shouldKeepPhrase(normalized)) {
    return;
  }

  const existing = store.get(normalized);

  if (existing) {
    existing.score += score;
    existing.sourceKinds.add(sourceKind);
    return;
  }

  store.set(normalized, {
    score,
    sourceKinds: new Set([sourceKind])
  });
}

function collectWeightedCandidates(pages: PageSnapshot[]) {
  const store = new Map<string, WeightedCandidate>();

  for (const page of pages) {
    const weightedSources: Array<{ texts: string[]; score: number; kind: string }> = [
      { texts: [page.title], score: page.pageType === "home" ? 8 : 5, kind: "title" },
      { texts: [page.metaDescription, page.heroText], score: 4, kind: "summary" },
      { texts: page.headings, score: page.pageType === "home" ? 6 : 4, kind: "heading" },
      { texts: page.navItems, score: 5, kind: "nav" },
      { texts: page.sectionLabels, score: 4, kind: "section" },
      { texts: page.contentHighlights, score: 3, kind: "body" }
    ];

    for (const source of weightedSources) {
      for (const text of source.texts.map(canonicalizeKeyword).filter(Boolean)) {
        for (const phrase of [...splitPhrases(text), ...extractPatternPhrases(text)]) {
          addWeightedPhrase(store, phrase, source.score, source.kind);
        }
      }
    }
  }

  return store;
}

function sortCandidates(store: Map<string, WeightedCandidate>) {
  return Array.from(store.entries())
    .sort((left, right) => {
      if (right[1].score !== left[1].score) {
        return right[1].score - left[1].score;
      }

      return right[0].length - left[0].length;
    })
    .map(([phrase]) => phrase);
}

function pruneOverlaps(items: string[]) {
  const kept: string[] = [];

  for (const item of items) {
    const normalized = canonicalizeKeyword(item);
    const duplicate = kept.some((existing) => existing === normalized || existing.includes(normalized));

    if (!duplicate) {
      kept.push(normalized);
    }
  }

  return kept;
}

function buildKeywordBuckets(pages: PageSnapshot[]) {
  const weighted = collectWeightedCandidates(pages);
  const sorted = sortCandidates(weighted);
  const menuCandidates = pruneOverlaps(
    sorted.filter((item) => menuPattern.test(item) || weighted.get(item)?.sourceKinds.has("nav") || weighted.get(item)?.sourceKinds.has("section"))
  );
  const activityCandidates = pruneOverlaps(sorted.filter((item) => activityPattern.test(item)));
  const targetCandidates = pruneOverlaps(sorted.filter((item) => audiencePattern.test(item)));
  const conversionCandidates = pruneOverlaps(sorted.filter((item) => conversionPattern.test(item)));
  const trustCandidates = pruneOverlaps(sorted.filter((item) => trustPattern.test(item) || partnerSuffixPattern.test(item)));

  return {
    keywordCandidates: sorted.slice(0, 24),
    menuCandidates: menuCandidates.slice(0, 16),
    activityCandidates: activityCandidates.slice(0, 14),
    targetCandidates: targetCandidates.slice(0, 10),
    conversionCandidates: conversionCandidates.slice(0, 10),
    trustCandidates: trustCandidates.slice(0, 10)
  };
}

function detectTestimonials(pages: PageSnapshot[]) {
  return pages.some((page) =>
    /testimonial|customer story|what our customers say|trusted by|후기|이용후기|활동후기/i.test(page.visibleText)
  );
}

function detectClientLogos(pages: PageSnapshot[]) {
  return pages.some((page) => /trusted by|customers|companies|후원사|협력기관|파트너/i.test(page.visibleText));
}

function detectMetrics(pages: PageSnapshot[]) {
  return pages.some((page) =>
    /\b\d{2,}\+|\b\d+%|\b\d+\s?(customers|users|teams|clients)\b|\d+\s*명|\d+\s*회|\d+\s*시간/i.test(page.visibleText)
  );
}

function detectCertifications(pages: PageSnapshot[]) {
  return pages.some((page) => /certified|iso|soc 2|gdpr|compliant|award|인증|영수증/i.test(page.visibleText));
}

function detectCaseStudies(pages: PageSnapshot[]) {
  return pages.some((page) => /case study|customer story|success story|활동 후기|사례/i.test(page.visibleText));
}

function detectLeadCapture(pages: PageSnapshot[]) {
  return pages.some((page) =>
    /type=["']email["']|newsletter|contact sales|book a demo|request demo|회원가입|로그인|신청하기|후원하기/i.test(
      page.html
    )
  );
}

function detectPricing(pages: PageSnapshot[]) {
  return pages.some(
    (page) => page.pageType === "pricing" || /\bpricing\b|\$\d+|\bper month\b|후원금|기부금|참가비/i.test(page.visibleText)
  );
}

function detectContentHub(pages: PageSnapshot[]) {
  return pages.some(
    (page) => page.pageType === "blog" || page.pageType === "resource" || /공지사항|후기|게시판|story/i.test(page.title)
  );
}

function titlePatterns(pages: PageSnapshot[]) {
  return pages
    .map((page) => page.title)
    .filter(Boolean)
    .map((title) => {
      if (title.includes("|")) {
        return "pipe";
      }

      if (title.includes("-")) {
        return "dash";
      }

      return "plain";
    });
}

function extractMatches(text: string, pattern: RegExp) {
  return Array.from(text.matchAll(pattern)).map((match) => canonicalizeKeyword(match[1] || match[0] || ""));
}

function extractLabeledValues(texts: string[], pattern: RegExp) {
  return uniq(texts.flatMap((text) => extractMatches(text, pattern))).slice(0, 6);
}

function collectSponsors(pages: PageSnapshot[]) {
  const sourceTexts = pages.flatMap((page) => [
    ...page.contentHighlights,
    ...page.imageAlts,
    ...page.headings,
    page.visibleText
  ]);

  const direct = uniq(
    sourceTexts.flatMap((text) => {
      if (!/후원|협력|파트너|지원기관|sponsor|partner/i.test(text)) {
        return [];
      }

      return text
        .split(/[,:|/]/)
        .map((item) => canonicalizeKeyword(item))
        .filter((item) => item.length >= 2)
        .filter((item) => partnerSuffixPattern.test(item));
    })
  );

  const fallback = uniq(
    sourceTexts.flatMap((text) =>
      Array.from(
        text.matchAll(
          /([가-힣A-Za-z][가-힣A-Za-z0-9&.\-\s]{1,24}(?:광역시|시청|진흥원|산업|도서|법인|은행|재단|협회|공사|센터|대학교|학교|병원|기업|그룹))/g
        )
      ).map((match) => canonicalizeKeyword(match[1]))
    )
  );

  return uniq([...direct, ...fallback]).slice(0, 10);
}

function collectCmsSignals(pages: PageSnapshot[]) {
  const signals: string[] = [];
  const urls = pages.map((page) => page.url).join(" ");
  const html = pages.map((page) => page.html).join(" ");

  if (/\/bbs\/board\.php|\/bbs\/page\.php|\/bbs\/password_lost\.php/i.test(urls)) {
    signals.push("그누보드 스타일 bbs 경로가 확인됨");
  }
  if (/gnuboard|그누보드/i.test(html)) {
    signals.push("그누보드 관련 문자열이 HTML에 노출됨");
  }
  if (/naver|네이버 로그인/i.test(html)) {
    signals.push("네이버 로그인 흔적이 보임");
  }
  if (/kakao|카카오 로그인/i.test(html)) {
    signals.push("카카오 로그인 흔적이 보임");
  }

  return uniq(signals);
}

function collectCommunitySignals(pages: PageSnapshot[]) {
  const joined = pages
    .flatMap((page) => [page.visibleText, ...page.navItems, ...page.headings, ...page.sectionLabels])
    .join(" ");
  const items: string[] = [];

  if (/회원가입|가입인사|회원등급/i.test(joined)) {
    items.push("회원가입과 회원 등급 구조가 보임");
  }
  if (/게시판|커뮤니티|수다|자유게시판|정보공유/i.test(joined)) {
    items.push("회원 게시판 중심 커뮤니티 구조가 보임");
  }
  if (/활동후기|후기|사진/i.test(joined)) {
    items.push("활동 후기와 사진 기록 중심 흐름이 보임");
  }
  if (/봉사신청|모집|정기모임|일정/i.test(joined)) {
    items.push("봉사 신청과 모집 일정 중심 운영 구조가 보임");
  }

  return uniq(items);
}

function collectUserFlowSignals(pages: PageSnapshot[]) {
  const joined = pages
    .flatMap((page) => [page.visibleText, ...page.navItems, ...page.headings, ...page.sectionLabels, ...page.ctaTexts])
    .join(" ");
  const items: string[] = [];

  if (/회원가입|가입/i.test(joined)) {
    items.push("회원가입");
  }
  if (/가입인사|회원등급/i.test(joined)) {
    items.push("가입인사");
  }
  if (/신청|모집|참여/i.test(joined)) {
    items.push("봉사 신청");
  }
  if (/활동|봉사/i.test(joined)) {
    items.push("봉사 참여");
  }
  if (/후기|리뷰|사진/i.test(joined)) {
    items.push("활동 후기 작성");
  }
  if (/게시판|커뮤니티|수다|정보공유/i.test(joined)) {
    items.push("커뮤니티 활동");
  }

  return uniq(items);
}

function buildContactDetails(pages: PageSnapshot[]) {
  const texts = uniq([
    ...pages.map((page) => page.visibleText),
    ...pages.flatMap((page) => page.contentHighlights),
    ...pages.flatMap((page) => page.headings)
  ]);

  return {
    representatives: extractLabeledValues(texts, /(?:대표자|대표|이사장|센터장)\s*[:：]?\s*([가-힣]{2,8})/gi),
    phones: uniq(
      texts.flatMap((text) =>
        Array.from(text.matchAll(/\b(?:01\d-\d{3,4}-\d{4}|0\d{1,2}-\d{3,4}-\d{4})\b/g)).map((match) => match[0])
      )
    ).slice(0, 6),
    emails: uniq(
      texts.flatMap((text) =>
        Array.from(text.matchAll(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi)).map((match) => match[0])
      )
    ).slice(0, 6),
    addresses: extractLabeledValues(
      texts,
      /(?:주소|소재지)\s*[:：]?\s*([가-힣A-Za-z0-9\s\-()]{10,90}?)(?=(?:전화|연락처|대표자|사업자|팩스|후원|이메일|$))/gi
    ),
    business_numbers: uniq(
      texts.flatMap((text) =>
        Array.from(text.matchAll(/\b\d{3}-\d{2}-\d{5}\b/g)).map((match) => match[0])
      )
    ).slice(0, 6),
    bank_accounts: uniq(
      texts.flatMap((text) =>
        Array.from(
          text.matchAll(
            /\b(?:부산은행|국민은행|신한은행|농협|하나은행|우리은행|기업은행|새마을금고|우체국)\s*[:：-]?\s*\d[\d-]{6,20}\b/gi
          )
        ).map((match) => canonicalizeKeyword(match[0]))
      )
    ).slice(0, 6)
  };
}

export function buildPageSummaries(pages: PageSnapshot[]): PageSummary[] {
  return pages.map((page) => ({
    page_type: page.pageType,
    url: page.url,
    title: page.title,
    meta_description: page.metaDescription,
    hero_text: page.heroText,
    headings: page.headings.slice(0, 10),
    cta_texts: page.ctaTexts.slice(0, 8),
    nav_items: page.navItems.slice(0, 10),
    section_labels: page.sectionLabels.slice(0, 10),
    content_highlights: page.contentHighlights.slice(0, 12)
  }));
}

export function buildExtractedSignals(pages: PageSnapshot[]): ExtractedSignals {
  const homepage = pages.find((page) => page.pageType === "home") || pages[0];
  const allCtas = Array.from(new Set(pages.flatMap((page) => page.ctaTexts))).slice(0, 12);
  const keywords = buildKeywordBuckets(pages);

  return {
    pricing_visible: detectPricing(pages),
    content_hub_present: detectContentHub(pages),
    testimonials_present: detectTestimonials(pages),
    client_logos_present: detectClientLogos(pages),
    metrics_present: detectMetrics(pages),
    certifications_present: detectCertifications(pages),
    case_studies_present: detectCaseStudies(pages),
    structured_data_present: pages.some((page) => page.hasStructuredData),
    canonical_present: pages.some((page) => page.hasCanonical),
    open_graph_present: pages.some((page) => page.hasOpenGraph),
    lead_capture_present: detectLeadCapture(pages),
    primary_cta_candidates: allCtas.slice(0, 6),
    homepage_section_order: homepage?.sectionLabels.slice(0, 10) ?? [],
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
    sponsor_candidates: collectSponsors(pages),
    cms_signals: collectCmsSignals(pages),
    community_signals: collectCommunitySignals(pages),
    user_flow_signals: collectUserFlowSignals(pages),
    contact_details: buildContactDetails(pages)
  };
}

export function buildAnalysisInput(targetUrl: string, pages: PageSnapshot[]): AnalysisInput {
  const resolvedUrl = pages[0]?.url ?? targetUrl;
  const rootDomain = new URL(resolvedUrl).hostname.replace(/^www\./i, "");

  return {
    targetSite: {
      input_url: targetUrl,
      resolved_url: resolvedUrl,
      root_domain: rootDomain
    },
    pageSummaries: buildPageSummaries(pages),
    extractedSignals: buildExtractedSignals(pages)
  };
}
