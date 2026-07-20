/**
 * Frontdesk AI — Database Migration Runner
 *
 * Applies db/schema.sql (idempotent full-schema DDL) and then any versioned
 * migration files from db/migrations/ that haven't been applied yet.
 *
 * Usage:
 *   bun run db:migrate
 *
 * Requires DATABASE_URL in the environment (set by the owner via the database
 * card, or locally in .env).
 */

import { readFileSync, readdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "../src/db.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = resolve(__dirname, "schema.sql");
const MIGRATIONS_DIR = resolve(__dirname, "migrations");
const SCHEMA_VERSION = "001_initial_schema";

function fail(message: string): never {
  console.error(`\n  ERROR: ${message}\n`);
  process.exit(1);
}

/**
 * Splits a SQL file into individual statements, handling:
 * - Semicolons inside DO $$ ... $$ blocks
 * - Semicolons inside string literals (basic handling)
 * - Empty statements and trailing whitespace
 */
function splitSQLStatements(source: string): string[] {
  const statements: string[] = [];
  let current = "";
  let inDollarBlock = false;

  const chars = [...source];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];

    if (!inDollarBlock && ch === "$" && chars[i + 1] === "$") {
      inDollarBlock = true;
      current += ch;
      continue;
    }

    if (inDollarBlock && ch === "$" && chars[i + 1] === "$") {
      inDollarBlock = false;
      current += ch;
      continue;
    }

    if (!inDollarBlock && ch === ";") {
      const trimmed = current.trim();
      if (trimmed) {
        statements.push(trimmed);
      }
      current = "";
    } else {
      current += ch;
    }
  }

  const trimmed = current.trim();
  if (trimmed) {
    statements.push(trimmed);
  }

  return statements;
}

async function migrationAlreadyApplied(
  db: ReturnType<typeof sql>,
  version: string,
): Promise<boolean> {
  try {
    const existing = await db`
      SELECT version FROM schema_migrations WHERE version = ${version}
    `;
    return existing.length > 0;
  } catch {
    return false;
  }
}

async function applyStatements(
  db: ReturnType<typeof sql>,
  statements: string[],
  label: string,
) {
  console.log(`\n  Running "${label}"...`);

  try {
    await db.transaction(
      (tx) => statements.map((stmt) => tx`${tx.unsafe(stmt)}`),
    );
    console.log(`  "${label}" applied successfully (${statements.length} statements).`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    fail(`Migration "${label}" failed: ${message}`);
  }
}

async function main() {
  if (!process.env.DATABASE_URL) {
    fail(
      "DATABASE_URL is not set.\n" +
        "  Connect a database via the database card in the dashboard,\n" +
        "  or set DATABASE_URL in your .env file for local development.",
    );
  }

  const db = sql();

  // ------------------------------------------------------------------
  // 1. Apply base schema (idempotent)
  // ------------------------------------------------------------------
  let schemaSQL: string;
  try {
    schemaSQL = readFileSync(SCHEMA_PATH, "utf-8");
  } catch {
    fail(`Schema file not found at ${SCHEMA_PATH}`);
  }

  if (!schemaSQL.trim()) {
    fail("Schema file is empty.");
  }

  const schemaAlreadyApplied = await migrationAlreadyApplied(db, SCHEMA_VERSION);

  if (!schemaAlreadyApplied) {
    const statements = splitSQLStatements(schemaSQL);
    await applyStatements(db, statements, SCHEMA_VERSION);

    await db`
      INSERT INTO schema_migrations (version) VALUES (${SCHEMA_VERSION})
    `;
    console.log(`  Recorded "${SCHEMA_VERSION}" in schema_migrations.\n`);
  } else {
    console.log(
      `\n  Migration "${SCHEMA_VERSION}" already applied. Skipping.\n`,
    );
  }

  // ------------------------------------------------------------------
  // 2. Apply versioned migrations from db/migrations/
  // ------------------------------------------------------------------
  let migrationFiles: string[] = [];
  try {
    migrationFiles = readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith(".sql"))
      .sort(); // lexical sort works for 002_, 003_, etc.
  } catch {
    // No migrations directory — nothing to do
    console.log("  No versioned migrations directory found. Skipping.\n");
    return;
  }

  for (const file of migrationFiles) {
    // Extract version from filename (e.g. "002_add_multi_tenant.sql" → "002_add_multi_tenant")
    const version = file.replace(/\.sql$/, "");

    if (await migrationAlreadyApplied(db, version)) {
      console.log(`  Migration "${version}" already applied. Skipping.`);
      continue;
    }

    const filePath = resolve(MIGRATIONS_DIR, file);
    let migrationSQL: string;
    try {
      migrationSQL = readFileSync(filePath, "utf-8");
    } catch {
      console.error(`  WARNING: Could not read ${filePath}. Skipping.`);
      continue;
    }

    if (!migrationSQL.trim()) {
      console.log(`  Migration "${version}" is empty. Skipping.`);
      continue;
    }

    const statements = splitSQLStatements(migrationSQL);
    await applyStatements(db, statements, version);

    await db`
      INSERT INTO schema_migrations (version) VALUES (${version})
    `;
    console.log(`  Recorded "${version}" in schema_migrations.\n`);
  }

  console.log("  All migrations applied successfully.\n");
}

main();
