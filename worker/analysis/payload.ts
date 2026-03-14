import type { CompetitorAnalysisPayload, Confidence, EvidenceItem } from "../../lib/types/report";

type RawEvidence = {
  label: string;
  detail: string;
  evidence_type: EvidenceItem["evidenceType"];
  confidence: Confidence;
  source_pages?: string[];
};

type RawKeyword = {
  keyword: string;
  intent: string;
  evidence_type: EvidenceItem["evidenceType"];
  confidence: Confidence;
};

type RawPayload = Record<string, any>;

function mapEvidence(items: RawEvidence[] = []) {
  return items.map((item) => ({
    label: item.label,
    detail: item.detail,
    evidenceType: item.evidence_type,
    confidence: item.confidence,
    sourcePages: item.source_pages || []
  }));
}

function mapKeywordList(items: RawKeyword[] = []) {
  return items.map((item) => item.keyword);
}

export function mapSchemaPayloadToAppPayload(raw: RawPayload): CompetitorAnalysisPayload {
  return {
    meta: {
      siteName: raw.meta.site_name,
      url: raw.meta.url,
      siteType: raw.meta.site_type,
      analysisDate: raw.meta.analysis_date,
      pagesCrawled: raw.meta.pages_crawled,
      confidence: raw.meta.confidence
    },
    executiveSummary: {
      summary: raw.executive_summary.summary,
      businessModel: raw.executive_summary.business_model,
      primaryConversionGoal: raw.executive_summary.primary_conversion_goal,
      topFindings: mapEvidence(raw.executive_summary.top_findings)
    },
    siteIdentity: {
      siteCategory: raw.site_identity.site_category,
      businessModel: raw.site_identity.business_model,
      mainPurpose: raw.site_identity.main_purpose,
      positioningSummary: raw.site_identity.positioning_summary
    },
    coreOffer: {
      primaryOffer: raw.core_offer.primary_offer,
      secondaryOffers: raw.core_offer.secondary_offers || [],
      offerCategories: raw.core_offer.offer_categories || [],
      pricingVisible: raw.core_offer.pricing_visible,
      offerClarity: raw.core_offer.offer_clarity
    },
    messaging: {
      headline: raw.messaging.headline,
      subheadline: raw.messaging.subheadline,
      valuePropositions: mapEvidence(raw.messaging.value_propositions),
      differentiators: mapEvidence(raw.messaging.differentiators),
      toneSummary: raw.messaging.tone_summary
    },
    audience: {
      primarySegments: mapEvidence(raw.audience.primary_segments),
      secondarySegments: mapEvidence(raw.audience.secondary_segments),
      painPoints: mapEvidence(raw.audience.pain_points),
      jobToBeDone: raw.audience.job_to_be_done
    },
    conversion: {
      primaryCta: {
        text: raw.conversion.primary_cta.text,
        type: raw.conversion.primary_cta.type,
        placement: raw.conversion.primary_cta.placement,
        targetUrl: raw.conversion.primary_cta.target_url,
        notes: raw.conversion.primary_cta.notes
      },
      secondaryCtas: (raw.conversion.secondary_ctas || []).map((item: any) => ({
        text: item.text,
        type: item.type,
        placement: item.placement,
        targetUrl: item.target_url,
        notes: item.notes
      })),
      ctaPlacementSummary: raw.conversion.cta_placement_summary,
      leadCapturePresent: raw.conversion.lead_capture_present,
      conversionFlow: raw.conversion.conversion_flow
    },
    informationArchitecture: {
      mainNavigation: raw.information_architecture.main_navigation || [],
      footerSummary: raw.information_architecture.footer_summary,
      keyPageTypes: raw.information_architecture.key_page_types || [],
      homepageSectionOrder: raw.information_architecture.homepage_section_order || [],
      internalLinkingStyle: raw.information_architecture.internal_linking_style
    },
    trustSignals: {
      testimonialsPresent: raw.trust_signals.testimonials_present,
      clientLogosPresent: raw.trust_signals.client_logos_present,
      metricsPresent: raw.trust_signals.metrics_present,
      certificationsPresent: raw.trust_signals.certifications_present,
      caseStudiesPresent: raw.trust_signals.case_studies_present,
      trustSummary: raw.trust_signals.trust_summary,
      signals: mapEvidence(raw.trust_signals.signals)
    },
    seo: {
      titlePattern: raw.seo.title_pattern,
      metaDescriptionUsage: raw.seo.meta_description_usage,
      headingStructure: raw.seo.heading_structure,
      urlStructure: raw.seo.url_structure,
      contentHubPresent: raw.seo.content_hub_present,
      internalLinkingDepth: raw.seo.internal_linking_depth,
      seoFoundationLevel: raw.seo.seo_foundation_level,
      seoActionsTaken: mapEvidence(raw.seo.seo_actions_taken),
      seoObservedResults: mapEvidence(raw.seo.seo_observed_results),
      seoResultSummary: raw.seo.seo_result_summary,
      seoOpportunities: mapEvidence(raw.seo.seo_opportunities)
    },
    visualBrand: {
      designTone: raw.visual_brand.design_tone,
      imageryPattern: raw.visual_brand.imagery_pattern,
      colorSummary: raw.visual_brand.color_summary,
      layoutDensity: raw.visual_brand.layout_density,
      designIntent: raw.visual_brand.design_intent
    },
    keywordMap: {
      brandKeywords: mapKeywordList(raw.keyword_map.brand_keywords),
      nonBrandKeywords: mapKeywordList(raw.keyword_map.non_brand_keywords),
      categoryKeywords: mapKeywordList(raw.keyword_map.category_keywords),
      problemKeywords: mapKeywordList(raw.keyword_map.problem_keywords),
      featureKeywords: mapKeywordList(raw.keyword_map.feature_keywords),
      intentSummary: raw.keyword_map.intent_summary
    },
    typeSpecific: {
      siteType: raw.type_specific.site_type,
      details: raw.type_specific.details || {}
    },
    finalInsights: {
      strengths: mapEvidence(raw.final_insights.strengths),
      weakSpots: mapEvidence(raw.final_insights.weak_spots),
      differentiationSignal: raw.final_insights.differentiation_signal,
      openQuestions: raw.final_insights.open_questions || []
    }
  };
}
