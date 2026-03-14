import { notFound } from "next/navigation";

import { ReportPending } from "@/components/report-pending";
import { ReportShell } from "@/components/report-shell";
import type { CompetitorReportRecord } from "@/lib/types/report";
import { getReportById } from "@/lib/server/reports";

export default async function ReportPage({
  params
}: {
  params: Promise<{ reportId: string }>;
}) {
  const { reportId } = await params;
  const report = await getReportById(reportId);

  if (!report) {
    notFound();
  }

  if (report.status !== "completed" || !report.reportPayload) {
    return (
      <ReportPending
        jobId={report.jobId}
        siteName={report.siteName}
        label={report.label}
        targetUrl={report.targetUrl}
        initialStatus={report.status}
      />
    );
  }

  return (
    <ReportShell
      report={report as CompetitorReportRecord & { reportPayload: NonNullable<CompetitorReportRecord["reportPayload"]> }}
    />
  );
}
