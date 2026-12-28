#!/usr/bin/env node
/**
 * Build/CI database migration runner for ratemy.music (`rmm_*` schema).
 * Runs DDL strictly out-of-band (never on cold-start API request hot paths)
 * using DATABASE_URL_UNPOOLED (preferred for Neon direct DDL) or DATABASE_URL.
 */
import { Client } from "pg";
import { schemaSql } from "../lib/db/schema.js";

const connectionString = String(
  process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || "",
).trim();

if (!connectionString) {
  console.log("[db:migrate] DATABASE_URL not set — skipping schema migration.");
  process.exit(0);
}

const RMM_MIGRATION_LOCK_KEY = 8842104;
const client = new Client({ connectionString, connectionTimeoutMillis: 15_000 });

try {
  await client.connect();
  await client.query("begin");
  await client.query("select pg_advisory_xact_lock($1)", [RMM_MIGRATION_LOCK_KEY]);
  await client.query(schemaSql);
  await client.query("commit");
  console.log("[db:migrate] ratemy.music (rmm_*) schema & indexes applied cleanly.");
} catch (err) {
  try {
    await client.query("rollback");
  } catch {
    // ignore rollback error
  }
  console.error("[db:migrate] migration failed:", err?.message || err);
  process.exit(1);
} finally {
  await client.end().catch(() => {});
}
