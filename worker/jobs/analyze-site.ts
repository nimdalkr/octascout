import { getPrisma } from "../../lib/prisma";
import { crawlSite } from "../analysis/crawl";
import { buildAnalysisInput } from "../analysis/extract";
import { getOctaMemoryDomainOverride } from "../analysis/octa-memory";
import { generateAnalysisPayload } from "../analysis/openai";
import type { AnalyzeSiteJobPayload } from "../analysis/types";

function parseAnalyzeSitePayload(data: unknown): AnalyzeSiteJobPayload {
  if (!data || typeof data !== "object") {
    throw new Error("Invalid analyze-site job payload.");
  }

  const candidate = data as Record<string, unknown>;

  if (
    typeof candidate.jobId !== "string" ||
    typeof candidate.reportId !== "string" ||
    typeof candidate.targetUrl !== "string"
  ) {
    throw new Error("Analyze-site job payload is missing required fields.");
  }

  return {
    jobId: candidate.jobId,
    reportId: candidate.reportId,
    targetUrl: candidate.targetUrl
  };
}

async function updateJob(jobId: string, data: {
  status?: "queued" | "crawling" | "extracting" | "classifying" | "analyzing" | "validating" | "completed" | "failed";
  progressPercent?: number;
  currentStage?: string;
  errorCode?: string | null;
  errorMessage?: string | null;
  siteType?:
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
    | "unknown"
    | null;
}) {
  const prisma = getPrisma();
  await prisma.analysisJob.update({
    where: { id: jobId },
    data
  });
}

export async function runAnalyzeSiteJob(data: unknown) {
  const payload = parseAnalyzeSitePayload(data);
  const prisma = getPrisma();

  await updateJob(payload.jobId, {
    status: "crawling",
    progressPercent: 10,
    currentStage: "crawling",
    errorCode: null,
    errorMessage: null
  });

  try {
    const pages = await crawlSite(payload.targetUrl, async (progress) => {
      const crawlShare = progress.total > 0 ? progress.completed / progress.total : 0;
      const progressPercent = Math.max(10, Math.min(34, Math.round(10 + crawlShare * 24)));
      const phaseLabel =
        progress.phase === "homepage"
          ? "홈페이지 수집 중"
          : progress.phase === "deep"
            ? `하위 페이지 수집 중 (${progress.completed}/${progress.total})`
            : `핵심 페이지 수집 중 (${progress.completed}/${progress.total})`;

      await updateJob(payload.jobId, {
        status: "crawling",
        progressPercent,
        currentStage: phaseLabel
      });
    });

    await prisma.$transaction([
      prisma.crawlPage.deleteMany({
        where: {
          analysisJobId: payload.jobId
        }
      }),
      prisma.extractedSignal.deleteMany({
        where: {
          analysisJobId: payload.jobId
        }
      })
    ]);

    await prisma.crawlPage.createMany({
      data: pages.map((page) => ({
        analysisJobId: payload.jobId,
        pageType: page.pageType,
        url: page.url,
        title: page.title,
        statusCode: page.statusCode,
        html: page.html,
        visibleText: page.visibleText
      }))
    });

    await updateJob(payload.jobId, {
      status: "extracting",
      progressPercent: 35,
      currentStage: "extracting"
    });

    await updateJob(payload.jobId, {
      status: "extracting",
      progressPercent: 45,
      currentStage: "seo_auditing"
    });

    const analysisInput = await buildAnalysisInput(payload.targetUrl, pages);

    await prisma.extractedSignal.create({
      data: {
        analysisJobId: payload.jobId,
        signalGroup: "analysis_input",
        payload: analysisInput as object
      }
    });

    await updateJob(payload.jobId, {
      status: "analyzing",
      progressPercent: 65,
      currentStage: "analyzing"
    });

    const reportPayload = await generateAnalysisPayload(analysisInput);
    const domainOverride = getOctaMemoryDomainOverride(reportPayload.meta.url);

    if (domainOverride?.forced_site_type) {
      reportPayload.meta.siteType = domainOverride.forced_site_type;
      reportPayload.siteIdentity.siteCategory = domainOverride.forced_site_type;
      reportPayload.typeSpecific.siteType = domainOverride.forced_site_type;

      if (reportPayload.classification?.siteTypeCandidates?.length) {
        reportPayload.classification.siteTypeCandidates[0] = {
          siteType: domainOverride.forced_site_type,
          score: Math.max(reportPayload.classification.siteTypeCandidates[0]?.score || 0, 99),
          confidence: "high"
        };
      }
    }

    await updateJob(payload.jobId, {
      status: "validating",
      progressPercent: 85,
      currentStage: "validating",
      siteType: reportPayload.meta.siteType
    });

    await prisma.$transaction([
      prisma.analysisJob.update({
        where: { id: payload.jobId },
        data: {
          status: "completed",
          progressPercent: 100,
          currentStage: "completed",
          siteType: reportPayload.meta.siteType,
          errorCode: null,
          errorMessage: null
        }
      }),
      prisma.report.update({
        where: { id: payload.reportId },
        data: {
          resolvedUrl: reportPayload.meta.url,
          siteName: reportPayload.meta.siteName,
          siteType: reportPayload.meta.siteType,
          status: "completed",
          reportPayload: reportPayload as object
        }
      }),
      prisma.extractedSignal.create({
        data: {
          analysisJobId: payload.jobId,
          signalGroup: "final_report_payload",
          payload: reportPayload as object
        }
      })
    ]);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown worker error.";

    await prisma.$transaction([
      prisma.analysisJob.update({
        where: { id: payload.jobId },
        data: {
          status: "failed",
          progressPercent: 100,
          currentStage: "failed",
          errorCode: "ANALYZE_SITE_FAILED",
          errorMessage: message
        }
      }),
      prisma.report.update({
        where: { id: payload.reportId },
        data: {
          status: "failed"
        }
      }),
      prisma.extractedSignal.create({
        data: {
          analysisJobId: payload.jobId,
          signalGroup: "worker_error",
          payload: {
            message
          }
        }
      })
    ]);

    throw error;
  }
}
