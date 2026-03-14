import { AnalysisJobStatus, Prisma, SiteType as PrismaSiteType } from "@prisma/client";

import { mockReportSummaries, getMockReportById } from "@/lib/mock-data";
import { getPrisma } from "@/lib/prisma";
import { enqueueAnalyzeSiteJob } from "@/lib/server/queue";
import { ensureDatabaseConfigured, normalizeSubmittedUrl } from "@/lib/server/url";
import type {
  AnalysisJobRecord,
  CompetitorReportRecord,
  SiteType
} from "@/lib/types/report";

const activeStatuses: AnalysisJobStatus[] = [
  "queued",
  "crawling",
  "extracting",
  "classifying",
  "analyzing",
  "validating"
];

function toIsoString(value: Date) {
  return value.toISOString();
}

function serializeJobRecord(job: {
  id: string;
  status: string;
  progressPercent: number;
  currentStage: string;
  createdAt: Date;
  updatedAt: Date;
  targetUrl: string;
  resolvedUrl: string | null;
  siteType: SiteType | null;
  errorCode: string | null;
  errorMessage: string | null;
  report?: { id: string } | null;
}): AnalysisJobRecord {
  return {
    jobId: job.id,
    reportId: job.report?.id ?? "",
    status: job.status,
    progressPercent: job.progressPercent,
    currentStage: job.currentStage,
    createdAt: toIsoString(job.createdAt),
    updatedAt: toIsoString(job.updatedAt),
    targetUrl: job.targetUrl,
    resolvedUrl: job.resolvedUrl ?? job.targetUrl,
    siteType: job.siteType,
    error:
      job.errorCode && job.errorMessage
        ? {
            code: job.errorCode,
            message: job.errorMessage
          }
        : null
  };
}

function serializeReportRecord(report: {
  id: string;
  analysisJobId: string;
  label: string | null;
  targetUrl: string;
  resolvedUrl: string | null;
  siteName: string | null;
  siteType: SiteType | null;
  status: string;
  analysisVersion: string;
  reportPayload: Prisma.JsonValue | null;
  createdAt: Date;
  updatedAt: Date;
}): CompetitorReportRecord {
  return {
    reportId: report.id,
    jobId: report.analysisJobId,
    label: report.label ?? "",
    targetUrl: report.targetUrl,
    resolvedUrl: report.resolvedUrl ?? report.targetUrl,
    siteName: report.siteName,
    siteType: report.siteType,
    status: report.status,
    createdAt: toIsoString(report.createdAt),
    updatedAt: toIsoString(report.updatedAt),
    analysisVersion: report.analysisVersion,
    reportPayload: (report.reportPayload as CompetitorReportRecord["reportPayload"]) ?? null
  };
}

export async function createAnalysisRequest(input: { url: string; label?: string }) {
  ensureDatabaseConfigured();
  const prisma = getPrisma();

  const { normalizedUrl, displayName } = normalizeSubmittedUrl(input.url);

  const duplicate = await prisma.analysisJob.findFirst({
    where: {
      targetUrl: normalizedUrl,
      status: {
        in: activeStatuses
      }
    },
    include: {
      report: true
    }
  });

  if (duplicate) {
    return {
      duplicate: true as const,
      job: serializeJobRecord(duplicate),
      reportId: duplicate.report?.id ?? ""
    };
  }

  const created = await prisma.$transaction(async (tx) => {
    const job = await tx.analysisJob.create({
      data: {
        targetUrl: normalizedUrl,
        resolvedUrl: normalizedUrl,
        status: "queued",
        progressPercent: 0,
        currentStage: "queued"
      }
    });

    const report = await tx.report.create({
      data: {
        analysisJobId: job.id,
        label: input.label?.trim() || null,
        targetUrl: normalizedUrl,
        resolvedUrl: normalizedUrl,
        siteName: displayName,
        status: "queued"
      }
    });

    return { job, report };
  });

  try {
    await enqueueAnalyzeSiteJob({
      jobId: created.job.id,
      reportId: created.report.id,
      targetUrl: normalizedUrl
    });
  } catch {
    await prisma.$transaction([
      prisma.analysisJob.update({
        where: { id: created.job.id },
        data: {
          status: "failed",
          currentStage: "failed",
          errorCode: "QUEUE_ENQUEUE_FAILED",
          errorMessage: "The analysis job could not be added to the worker queue."
        }
      }),
      prisma.report.update({
        where: { id: created.report.id },
        data: {
          status: "failed"
        }
      })
    ]);

    throw new Error("QUEUE_ENQUEUE_FAILED");
  }

  return {
    duplicate: false as const,
    job: serializeJobRecord({
      ...created.job,
      report: {
        id: created.report.id
      }
    }),
    reportId: created.report.id
  };
}

export async function getAnalysisJob(jobId: string) {
  ensureDatabaseConfigured();
  const prisma = getPrisma();

  const job = await prisma.analysisJob.findUnique({
    where: { id: jobId },
    include: { report: true }
  });

  return job ? serializeJobRecord(job) : null;
}

export async function listReports(input: {
  page?: number;
  pageSize?: number;
  status?: string | null;
  siteType?: SiteType | null;
  query?: string | null;
}) {
  if (!process.env.DATABASE_URL) {
    return {
      items: mockReportSummaries,
      pagination: {
        page: 1,
        pageSize: mockReportSummaries.length,
        totalItems: mockReportSummaries.length,
        totalPages: 1
      }
    };
  }

  const prisma = getPrisma();
  const page = Math.max(input.page ?? 1, 1);
  const pageSize = Math.min(Math.max(input.pageSize ?? 20, 1), 100);
  const skip = (page - 1) * pageSize;

  const where: Prisma.ReportWhereInput = {
    status: input.status || undefined,
    siteType: (input.siteType as PrismaSiteType | null | undefined) || undefined,
    OR: input.query
      ? [
          { label: { contains: input.query, mode: "insensitive" } },
          { targetUrl: { contains: input.query, mode: "insensitive" } },
          { siteName: { contains: input.query, mode: "insensitive" } }
        ]
      : undefined
  };

  const [items, totalItems] = await Promise.all([
    prisma.report.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip,
      take: pageSize
    }),
    prisma.report.count({ where })
  ]);

  return {
    items: items.map((item) => serializeReportRecord(item)),
    pagination: {
      page,
      pageSize,
      totalItems,
      totalPages: Math.max(Math.ceil(totalItems / pageSize), 1)
    }
  };
}

export async function getReportById(reportId: string) {
  if (!process.env.DATABASE_URL) {
    return getMockReportById(reportId) ?? null;
  }

  const prisma = getPrisma();
  const report = await prisma.report.findUnique({
    where: { id: reportId }
  });

  return report ? serializeReportRecord(report) : null;
}
