import { PgBoss } from "pg-boss";

let boss: PgBoss | null = null;

export function createQueue() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required to create the queue.");
  }

  if (!boss) {
    boss = new PgBoss({
      connectionString: process.env.DATABASE_URL,
      schema: "pgboss",
      migrate: false
    });
  }

  return boss;
}
