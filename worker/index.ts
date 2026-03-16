import "dotenv/config";

import { getPrisma } from "../lib/prisma";
import { createQueue } from "../lib/queue";
import { runAnalyzeSiteJob } from "./jobs/analyze-site";
import { runRepairSectionJob } from "./jobs/repair-section";

const activeJobStatuses = ["queued", "crawling", "extracting", "classifying", "analyzing", "validating"] as const;
const STALE_JOB_THRESHOLD_MS = 10 * 60 * 1000;

async function recoverStaleJobs() {
  const prisma = getPrisma();
  const staleBefore = new Date(Date.now() - STALE_JOB_THRESHOLD_MS);
  const staleJobs = await prisma.analysisJob.findMany({
    where: {
      status: {
        in: [...activeJobStatuses]
      },
      updatedAt: {
        lt: staleBefore
      }
    },
    include: {
      report: true
    }
  });

  for (const job of staleJobs) {
    await prisma.$transaction([
      prisma.analysisJob.update({
        where: { id: job.id },
        data: {
          status: "failed",
          progressPercent: 100,
          currentStage: "failed",
          errorCode: "STALE_JOB_RECOVERED",
          errorMessage: "The worker was restarted before this analysis could finish."
        }
      }),
      prisma.report.update({
        where: { id: job.report?.id ?? "" },
        data: {
          status: "failed"
        }
      }),
      prisma.extractedSignal.create({
        data: {
          analysisJobId: job.id,
          signalGroup: "worker_error",
          payload: {
            message: "Recovered stale job during worker startup."
          }
        }
      })
    ]);
  }

  if (staleJobs.length > 0) {
    console.warn(`Recovered ${staleJobs.length} stale analysis job(s) on worker startup.`);
  }
}

async function main() {
  const boss = createQueue();

  boss.on("error", (error) => {
    console.error("pg-boss worker error.", error);
  });

  await boss.start();
  await boss.createQueue("analyze-site");
  await boss.createQueue("repair-section");
  await recoverStaleJobs();

  await boss.work("analyze-site", async (jobs) => {
    for (const job of jobs) {
      await runAnalyzeSiteJob(job.data);
    }
  });

  await boss.work("repair-section", async (jobs) => {
    for (const job of jobs) {
      await runRepairSectionJob(job.data);
    }
  });

  console.log("OctaScout worker started.");
}

main().catch((error) => {
  console.error("Worker startup failed.", error);
  process.exit(1);
});
