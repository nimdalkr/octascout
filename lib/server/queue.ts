import type { PgBoss } from "pg-boss";

import { createQueue } from "@/lib/queue";

let startPromise: Promise<PgBoss> | null = null;

export async function getStartedQueue() {
  if (!startPromise) {
    startPromise = (async () => {
      const boss = createQueue();
      await boss.start();
      await boss.createQueue("analyze-site");
      await boss.createQueue("repair-section");
      return boss;
    })();
  }

  return startPromise;
}

export async function enqueueAnalyzeSiteJob(payload: {
  jobId: string;
  reportId: string;
  targetUrl: string;
}) {
  const boss = await getStartedQueue();
  await boss.send("analyze-site", payload);
}
