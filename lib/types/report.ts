export type SiteType =
  | "exchange_platform"
  | "streaming_service"
  | "platform_service"
  | "marketplace"
  | "tool_utility"
  | "landing_leadgen"
  | "community"
  | "agency_service"
  | "corporate_brand"
  | "ecommerce_store"
  | "saas_platform"
  | "content_media"
  | "mixed"
  | "unknown";

export type Confidence = "high" | "medium" | "low";
export type EvidenceType = "observed" | "derived" | "inferred";

export interface EvidenceItem {
  label: string;
  detail: string;
  evidenceType: EvidenceType;
  confidence: Confidence;
  sourcePages?: string[];
}

export interface CtaItem {
  text: string;
  type: string;
  placement: string;
  targetUrl?: string;
  notes?: string;
}

export interface CompetitorAnalysisPayload {
  meta: {
    siteName: string;
    url: string;
    siteType: SiteType;
    analysisDate: string;
    pagesCrawled: number;
    confidence: Confidence;
  };
  classification?: {
    siteTypeCandidates: Array<{
      siteType: SiteType;
      score: number;
      confidence: Confidence;
    }>;
    pageTypeSummary: Array<{
      pageType: string;
      count: number;
    }>;
  };
  executiveSummary: {
    summary: string;
    businessModel: string;
    primaryConversionGoal: string;
    topFindings: EvidenceItem[];
  };
  siteIdentity: {
    siteCategory: string;
    businessModel: string;
    mainPurpose: string;
    positioningSummary: string;
  };
  coreOffer: {
    primaryOffer: string;
    secondaryOffers: string[];
    offerCategories: string[];
    pricingVisible: boolean;
    offerClarity: "clear" | "moderate" | "unclear";
  };
  messaging: {
    headline: string;
    subheadline: string;
    valuePropositions: EvidenceItem[];
    differentiators: EvidenceItem[];
    toneSummary: string;
  };
  audience: {
    primarySegments: EvidenceItem[];
    secondarySegments: EvidenceItem[];
    painPoints: EvidenceItem[];
    jobToBeDone: string;
  };
  conversion: {
    primaryCta: CtaItem;
    secondaryCtas: CtaItem[];
    ctaPlacementSummary: string;
    leadCapturePresent: boolean;
    conversionFlow: string;
  };
  informationArchitecture: {
    mainNavigation: string[];
    footerSummary: string;
    keyPageTypes: string[];
    homepageSectionOrder: string[];
    internalLinkingStyle: string;
  };
  trustSignals: {
    testimonialsPresent: boolean;
    clientLogosPresent: boolean;
    metricsPresent: boolean;
    certificationsPresent: boolean;
    caseStudiesPresent: boolean;
    trustSummary: string;
    signals: EvidenceItem[];
  };
  seo: {
    titlePattern: string;
    metaDescriptionUsage: string;
    headingStructure: string;
    urlStructure: string;
    contentHubPresent: boolean;
    internalLinkingDepth: string;
    seoFoundationLevel?: "strong" | "moderate" | "weak";
    seoEffortLevel?: "low" | "moderate" | "high" | "very_high";
    seoStrategyModelPrimary?: string;
    seoStrategyModelSecondary?: string[];
    targetedIntentTypes?: string[];
    conversionFromSeoProfile?: string;
    howTheyDoSeo?: string[];
    seoActionsTaken?: EvidenceItem[];
    seoObservedResults?: EvidenceItem[];
    seoResultSummary?: string;
    seoOpportunities: EvidenceItem[];
  };
  visualBrand: {
    designTone: string;
    imageryPattern: string;
    colorSummary: string;
    layoutDensity: string;
    designIntent: string;
  };
  keywordMap: {
    brandKeywords: string[];
    nonBrandKeywords: string[];
    categoryKeywords: string[];
    problemKeywords: string[];
    featureKeywords: string[];
    intentSummary: string;
  };
  typeSpecific: {
    siteType: SiteType;
    details: Record<string, unknown>;
  };
  finalInsights: {
    strengths: EvidenceItem[];
    weakSpots: EvidenceItem[];
    differentiationSignal: string;
    openQuestions: string[];
  };
}

export interface AnalysisJobRecord {
  jobId: string;
  reportId: string;
  status: string;
  progressPercent: number;
  currentStage: string;
  createdAt: string;
  updatedAt: string;
  targetUrl: string;
  resolvedUrl: string;
  siteType: SiteType | null;
  error: { code: string; message: string } | null;
}

export interface ReportSummaryRecord {
  reportId: string;
  jobId: string;
  label: string;
  targetUrl: string;
  siteName: string | null;
  siteType: SiteType | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompetitorReportRecord extends ReportSummaryRecord {
  resolvedUrl: string;
  analysisVersion: string;
  reportPayload: CompetitorAnalysisPayload | null;
}
