import "dotenv/config";

import { createQueue } from "../lib/queue";
import { runAnalyzeSiteJob } from "./jobs/analyze-site";
import { runRepairSectionJob } from "./jobs/repair-section";

async function main() {
  const boss = createQueue();

  await boss.start();
  await boss.createQueue("analyze-site");
  await boss.createQueue("repair-section");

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
