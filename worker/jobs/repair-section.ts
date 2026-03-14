import { getPrisma } from "../../lib/prisma";

type RepairSectionJobPayload = {
  reportId: string;
  sectionName: string;
  reason: string;
};

function parseRepairPayload(data: unknown): RepairSectionJobPayload {
  if (!data || typeof data !== "object") {
    throw new Error("Invalid repair-section job payload.");
  }

  const candidate = data as Record<string, unknown>;

  if (
    typeof candidate.reportId !== "string" ||
    typeof candidate.sectionName !== "string" ||
    typeof candidate.reason !== "string"
  ) {
    throw new Error("Repair-section payload is missing required fields.");
  }

  return {
    reportId: candidate.reportId,
    sectionName: candidate.sectionName,
    reason: candidate.reason
  };
}

export async function runRepairSectionJob(data: unknown) {
  const payload = parseRepairPayload(data);
  const prisma = getPrisma();
  const report = await prisma.report.findUnique({
    where: {
      id: payload.reportId
    }
  });

  if (!report) {
    throw new Error("Repair-section job could not find the target report.");
  }

  await prisma.extractedSignal.create({
    data: {
      analysisJobId: report.analysisJobId,
      signalGroup: "repair_section_requested",
      payload
    }
  });

  // Section-level repair currently happens inline inside the single analyze job.
  // This queue remains available for later expansion when repair needs to be retried separately.
}
