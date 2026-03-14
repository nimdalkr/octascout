import type {
  AnalysisJobRecord,
  CompetitorAnalysisPayload,
  CompetitorReportRecord,
  ReportSummaryRecord
} from "@/lib/types/report";

const basePayload: CompetitorAnalysisPayload = {
  meta: {
    siteName: "Acme Project Cloud",
    url: "https://acme.example",
    siteType: "saas_platform",
    analysisDate: "2026-03-15T00:00:00.000Z",
    pagesCrawled: 6,
    confidence: "medium"
  },
  executiveSummary: {
    summary:
      "A SaaS homepage focused on project operations teams, using proof-heavy messaging and free-trial conversion.",
    businessModel: "B2B SaaS subscription",
    primaryConversionGoal: "Free trial signup",
    topFindings: [
      {
        label: "Free-trial led funnel",
        detail: "Hero and repeated CTA clusters push trial signup before deep product education.",
        evidenceType: "derived",
        confidence: "high"
      },
      {
        label: "Feature plus proof structure",
        detail: "The homepage moves from product benefit to customer logos and then to feature modules.",
        evidenceType: "observed",
        confidence: "medium"
      }
    ]
  },
  siteIdentity: {
    siteCategory: "Project management SaaS",
    businessModel: "Subscription software",
    mainPurpose: "Convince teams to try the product or request a demo",
    positioningSummary: "Frames itself as a modern coordination platform for operations-heavy teams."
  },
  coreOffer: {
    primaryOffer: "Project management workspace for planning, execution, and reporting.",
    secondaryOffers: ["Enterprise rollout support", "Analytics add-on"],
    offerCategories: ["Planning", "Collaboration", "Reporting"],
    pricingVisible: true,
    offerClarity: "clear"
  },
  messaging: {
    headline: "Plan, track, and ship work in one place.",
    subheadline:
      "Acme helps distributed teams coordinate projects, automate updates, and keep stakeholders aligned.",
    valuePropositions: [
      {
        label: "Operational clarity",
        detail: "The site repeatedly promises a single view of work, status, and blockers.",
        evidenceType: "derived",
        confidence: "high"
      }
    ],
    differentiators: [
      {
        label: "Built for operations teams",
        detail: "Messaging leans into workflow complexity instead of general productivity language.",
        evidenceType: "inferred",
        confidence: "medium"
      }
    ],
    toneSummary: "Confident, direct, and proof-led."
  },
  audience: {
    primarySegments: [
      {
        label: "Operations leaders",
        detail: "Role-based copy emphasizes coordination, status visibility, and process control.",
        evidenceType: "inferred",
        confidence: "medium"
      }
    ],
    secondarySegments: [],
    painPoints: [
      {
        label: "Fragmented coordination",
        detail: "Copy repeatedly refers to scattered updates and unclear project ownership.",
        evidenceType: "derived",
        confidence: "high"
      }
    ],
    jobToBeDone: "Help teams coordinate complex work with fewer manual status updates."
  },
  conversion: {
    primaryCta: {
      text: "Start free trial",
      type: "trial",
      placement: "hero",
      targetUrl: "https://acme.example/signup"
    },
    secondaryCtas: [
      {
        text: "Book a demo",
        type: "demo",
        placement: "header",
        targetUrl: "https://acme.example/demo"
      }
    ],
    ctaPlacementSummary: "Primary CTA appears in the hero, header, pricing teaser, and footer.",
    leadCapturePresent: true,
    conversionFlow: "Homepage to signup or demo request, with pricing and feature pages as support."
  },
  informationArchitecture: {
    mainNavigation: ["Product", "Pricing", "Resources", "Enterprise"],
    footerSummary: "Footer groups product, solutions, resources, and company links.",
    keyPageTypes: ["home", "pricing", "feature", "resource", "contact"],
    homepageSectionOrder: ["Hero", "Logos", "Features", "Use cases", "Pricing teaser", "CTA"],
    internalLinkingStyle: "Shallow navigation with hub links to features and resources."
  },
  trustSignals: {
    testimonialsPresent: true,
    clientLogosPresent: true,
    metricsPresent: false,
    certificationsPresent: false,
    caseStudiesPresent: true,
    trustSummary: "Social proof and customer stories do more work than quantified performance claims.",
    signals: [
      {
        label: "Customer logos",
        detail: "A logo strip appears near the top of the homepage.",
        evidenceType: "observed",
        confidence: "high"
      },
      {
        label: "Case studies",
        detail: "The nav and footer both link to customer stories.",
        evidenceType: "observed",
        confidence: "high"
      }
    ]
  },
  seo: {
    titlePattern: "Brand plus category pattern across core pages.",
    metaDescriptionUsage: "Present on core pages and written in product-led language.",
    headingStructure: "One strong H1 per page with feature-focused H2 sections.",
    urlStructure: "Clean, shallow slugs for pricing, features, and resources.",
    contentHubPresent: true,
    internalLinkingDepth: "moderate",
    seoOpportunities: [
      {
        label: "More use-case landing pages",
        detail: "Feature pages exist, but role or industry-specific entry points appear limited.",
        evidenceType: "inferred",
        confidence: "medium"
      }
    ]
  },
  visualBrand: {
    designTone: "Product-led and polished",
    imageryPattern: "Dashboard screenshots paired with light editorial illustrations",
    colorSummary: "High-contrast green accents over warm neutrals",
    layoutDensity: "balanced",
    designIntent: "Build confidence through product clarity rather than visual novelty."
  },
  keywordMap: {
    brandKeywords: ["Acme", "Acme Project Cloud"],
    nonBrandKeywords: ["project management software", "team coordination"],
    categoryKeywords: ["project management", "operations software"],
    problemKeywords: ["status visibility", "workflow bottlenecks"],
    featureKeywords: ["dashboards", "automation", "project reporting"],
    intentSummary: "Commercial product intent supported by light educational content."
  },
  typeSpecific: {
    siteType: "saas_platform",
    details: {
      mainFeatures: ["Planning boards", "Status dashboards", "Automated reports"],
      useCases: ["Cross-team coordination", "Executive reporting"],
      trialOrDemoStrategy: "Pushes free trial first and enterprise demo second.",
      pricingModel: "Tiered plans with enterprise contact path."
    }
  },
  finalInsights: {
    strengths: [
      {
        label: "Clear offer",
        detail: "The homepage quickly explains what the product does and where it fits.",
        evidenceType: "derived",
        confidence: "high"
      }
    ],
    weakSpots: [
      {
        label: "Limited quantified proof",
        detail: "The site relies on logos and stories more than metrics or ROI claims.",
        evidenceType: "observed",
        confidence: "medium"
      }
    ],
    differentiationSignal: "Operations-specific framing instead of generic productivity language.",
    openQuestions: ["How strong are industry-specific landing pages outside the core navigation?"]
  }
};

export const mockReports: CompetitorReportRecord[] = [
  {
    reportId: "mock-acme",
    jobId: "job-mock-acme",
    label: "Acme competitor",
    targetUrl: "https://acme.example",
    resolvedUrl: "https://acme.example/",
    siteName: "Acme Project Cloud",
    siteType: "saas_platform",
    status: "completed",
    createdAt: "2026-03-15",
    updatedAt: "2026-03-15",
    analysisVersion: "v1",
    reportPayload: basePayload
  }
];

export const mockReportSummaries: ReportSummaryRecord[] = mockReports.map((report) => ({
  reportId: report.reportId,
  jobId: report.jobId,
  label: report.label,
  targetUrl: report.targetUrl,
  siteName: report.siteName,
  siteType: report.siteType,
  status: report.status,
  createdAt: report.createdAt,
  updatedAt: report.updatedAt
}));

export function getMockReportById(reportId: string) {
  return mockReports.find((report) => report.reportId === reportId);
}

export function createMockAnalysisJob(
  url: string,
  _label?: string
): AnalysisJobRecord & { report_id: string; job_id: string } {
  const now = new Date().toISOString();

  return {
    jobId: "job-mock-acme",
    reportId: "mock-acme",
    status: "queued",
    progressPercent: 0,
    currentStage: "queued",
    createdAt: now,
    updatedAt: now,
    targetUrl: url,
    resolvedUrl: url,
    siteType: null,
    error: null,
    job_id: "job-mock-acme",
    report_id: "mock-acme"
  };
}

export function getMockAnalysisJob(jobId: string): AnalysisJobRecord | null {
  if (jobId !== "job-mock-acme") {
    return null;
  }

  return {
    jobId,
    reportId: "mock-acme",
    status: "completed",
    progressPercent: 100,
    currentStage: "completed",
    createdAt: "2026-03-15T00:00:00.000Z",
    updatedAt: new Date().toISOString(),
    targetUrl: "https://acme.example",
    resolvedUrl: "https://acme.example/",
    siteType: "saas_platform",
    error: null
  };
}
