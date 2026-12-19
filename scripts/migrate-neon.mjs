import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join, resolve, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { config } from "dotenv";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import * as tables from "../database/postgres/drizzle-schema.ts";
import * as relations from "../database/postgres/drizzle-relations.ts";

const schema = { ...tables, ...relations };
const migrationsFolder = resolve("database/postgres/migrations");
const destinationBucket = "uploads";
const lockKey = "afora-firebase-neon-import";

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));

export async function readBackup(directory) {
  const directoryPath = resolve(directory);
  const audit = await readJson(join(directoryPath, "audit-report.json"));
  const data = await readJson(join(directoryPath, "normalized-data.json"));
  const load = await readFile(join(directoryPath, "load.sql"), "utf8");
  const snapshotSchema = await readFile(join(directoryPath, "schema.sql"), "utf8");
  assert.equal(
    snapshotSchema,
    await readFile("database/postgres/schema.sql", "utf8"),
    "Backup uses a different Schema"
  );
  assert.deepEqual(
    Object.fromEntries(Object.entries(data).map(([table, rows]) => [table, rows.length])),
    audit.table_counts
  );
  assert.match(load, /^\\set ON_ERROR_STOP on\s*BEGIN;[\s\S]*COMMIT;\s*$/);

  const root = dirname(directoryPath);
  const files = [];
  const manifestCache = new Map();
  const originalKeys = new Set();
  for (const object of data["afora.storage_objects"]) {
    const absolutePath = resolve(root, object.backup_path);
    assert.ok(absolutePath.startsWith(`${root}/`), "Storage backup path escapes its directory");
    const content = await readFile(absolutePath);
    assert.equal(content.length, object.size_bytes);
    assert.equal(sha256(content), object.sha256, "Local Storage checksum mismatch");
    assert.ok(
      !originalKeys.has(object.source_key),
      "Multiple object generations share a destination key"
    );
    originalKeys.add(object.source_key);
    const manifestPath = join(root, object.backup_path.split("/")[0], "manifest.json");
    if (!manifestCache.has(manifestPath))
      manifestCache.set(manifestPath, await readJson(manifestPath));
    const manifest = manifestCache.get(manifestPath);
    const original = manifest.objects.find(
      (entry) =>
        entry.metadata.name === object.source_key &&
        String(entry.metadata.generation) === object.source_generation
    );
    assert.ok(original?.live, "Only live source objects can share their original destination path");
    files.push({ object, content, metadata: original.metadata });
  }
  return {
    directoryPath,
    audit,
    data,
    files,
    loadBody: load.replace(/^\\set ON_ERROR_STOP on\s*BEGIN;\s*/, "").replace(/\s*COMMIT;\s*$/, ""),
  };
}

async function readObject(storage, key) {
  try {
    const result = await storage.send(
      new GetObjectCommand({ Bucket: destinationBucket, Key: key })
    );
    return Buffer.from(await result.Body.transformToByteArray());
  } catch (error) {
    if (error.$metadata?.httpStatusCode === 404 || error.name === "NoSuchKey") return null;
    throw error;
  }
}

function verifyObject(actual, file) {
  assert.ok(
    actual && actual.length === file.content.length && sha256(actual) === file.object.sha256,
    `Destination object differs from backup (${file.object.id})`
  );
}

export async function uploadStorage(storage, files) {
  const pending = [];
  let existing = 0;
  // Reject conflicting destination content before writing any object.
  for (const file of files) {
    const actual = await readObject(storage, file.object.source_key);
    if (actual) {
      verifyObject(actual, file);
      existing++;
    } else pending.push(file);
  }
  for (const [index, file] of pending.entries()) {
    const { object, content, metadata } = file;
    try {
      await storage.send(
        new PutObjectCommand({
          Bucket: destinationBucket,
          Key: object.source_key,
          Body: content,
          ContentType: metadata.contentType,
          ContentDisposition: metadata.contentDisposition,
          ContentEncoding: metadata.contentEncoding,
          CacheControl: metadata.cacheControl,
          IfNoneMatch: "*",
          Metadata: { sha256: object.sha256 },
        })
      );
    } catch (error) {
      // Another migration may have uploaded the same object after the initial check.
      if (![409, 412].includes(error.$metadata?.httpStatusCode)) throw error;
    }
    verifyObject(await readObject(storage, object.source_key), file);
    console.log(`Verified Storage object ${index + 1 + existing}/${files.length}`);
  }
  return {
    bucket: destinationBucket,
    objects: files.length,
    uploaded: pending.length,
    alreadyPresent: existing,
    bytes: files.reduce((sum, file) => sum + file.content.length, 0),
    originalPathsPreserved: true,
    allChecksumsVerified: true,
  };
}

async function tableCounts(client, expected) {
  const names = Object.keys(expected);
  assert.ok(names.every((name) => /^(afora|migration)\.[a-z_]+$/.test(name)));
  const { rows } = await client.query(
    names
      .map((name) => `SELECT '${name}' AS table_name, count(*)::int AS count FROM ${name}`)
      .join(" UNION ALL ")
  );
  return Object.fromEntries(rows.map((row) => [row.table_name, row.count]));
}

async function inspectTargetDatabase(client, backup) {
  const { rows } = await client.query(
    "SELECT count(*)::int AS n FROM pg_namespace WHERE nspname IN ('afora','migration')"
  );
  if (!rows[0].n) return;
  assert.equal(rows[0].n, 2, "Unexpected partially initialized target schemas");
  const journal = await client.query(
    "SELECT to_regclass('drizzle.__drizzle_migrations') IS NOT NULL AS present"
  );
  assert.ok(
    journal.rows[0].present,
    "Existing target schema was not created by this Drizzle migration"
  );
  const counts = await tableCounts(client, backup.audit.table_counts);
  if (!Object.values(counts).every((count) => count === 0)) {
    assert.deepEqual(
      counts,
      backup.audit.table_counts,
      "Target database already contains different data"
    );
  }
}

async function verifyDatabase(client, backup) {
  const counts = await tableCounts(client, backup.audit.table_counts);
  assert.deepEqual(
    counts,
    backup.audit.table_counts,
    "Database row counts do not match the cleaned backup"
  );
  const source = await client.query("SELECT path, raw_document FROM migration.source_documents");
  const originals = new Map(
    backup.data["migration.source_documents"].map((row) => [row.path, row.raw_document])
  );
  for (const row of source.rows) {
    assert.deepEqual(
      row.raw_document,
      originals.get(row.path),
      "Imported source document differs from the backup"
    );
  }
  const stored = await client.query(
    "SELECT id::text, source_key, destination_key, destination_bucket, size_bytes::text, sha256 FROM afora.storage_objects"
  );
  const storage = new Map(backup.files.map((file) => [file.object.id, file.object]));
  for (const row of stored.rows) {
    const original = storage.get(row.id);
    assert.equal(row.source_key, original.source_key);
    assert.equal(row.destination_key, original.source_key);
    assert.equal(row.destination_bucket, destinationBucket);
    assert.equal(row.size_bytes, String(original.size_bytes));
    assert.equal(row.sha256, original.sha256);
  }
  const result = await client.query(`SELECT jsonb_build_object(
    'postgres_version', current_setting('server_version'),
    'foreign_keys', (SELECT count(*) FROM pg_constraint WHERE contype='f' AND convalidated AND connamespace IN ('afora'::regnamespace,'migration'::regnamespace)),
    'active_tasks', (SELECT count(*) FROM afora.active_tasks),
    'active_stages', (SELECT count(*) FROM afora.active_stages),
    'active_task_assignment_violations', (SELECT count(*) FROM afora.active_tasks t JOIN afora.stages s ON s.id=t.stage_id WHERE t.assignee_id IS NOT NULL AND NOT EXISTS(SELECT FROM afora.team_memberships m WHERE m.team_id=s.team_id AND m.user_id=t.assignee_id)),
    'cross_group_assignment_violations', (SELECT count(*) FROM afora.team_assignments a JOIN afora.group_memberships m ON a.membership_id=m.id JOIN afora.teams t ON a.team_id=t.id WHERE a.group_id<>m.group_id OR a.group_id<>t.group_id),
    'group_roles', (SELECT jsonb_object_agg(role, n) FROM (SELECT role,count(*) AS n FROM afora.group_memberships GROUP BY role) r),
    'group_membership_status', (SELECT jsonb_build_object('memberships', count(*), 'pending_assignment', count(*) FILTER (WHERE assignment_status='pending_assignment'), 'assigned', count(*) FILTER (WHERE assignment_status='assigned'), 'multiple_teams', count(*) FILTER (WHERE team_count>1), 'team_assignments', sum(team_count)) FROM afora.group_membership_status),
    'recovery_codes', (SELECT count(*) FROM afora.auth_recovery_codes),
    'leaderboard_participants', (SELECT count(*) FROM afora.team_leaderboard),
    'leaderboard_points', (SELECT sum(total_points) FROM afora.team_leaderboard)
  ) AS summary`);
  const summary = result.rows[0].summary;
  assert.equal(summary.active_task_assignment_violations, 0);
  assert.equal(summary.cross_group_assignment_violations, 0);
  assert.equal(summary.active_tasks, backup.audit.active_tasks);
  assert.equal(summary.active_stages, backup.audit.active_stages);
  assert.deepEqual(summary.group_roles, backup.audit.group_roles);
  assert.deepEqual(summary.group_membership_status, backup.audit.group_membership_status);
  return {
    allTableCountsMatch: true,
    sourceDocumentsVerified: source.rowCount,
    storageMappingsVerified: stored.rowCount,
    tableCounts: counts,
    ...summary,
  };
}

export async function applyDatabase(pool, backup) {
  const client = await pool.connect();
  const db = drizzle(client, { schema });
  try {
    await client.query("SELECT pg_advisory_lock(hashtext($1))", [lockKey]);
    await inspectTargetDatabase(client, backup);
    await migrate(db, { migrationsFolder });
    await client.query("BEGIN");
    try {
      const counts = await tableCounts(client, backup.audit.table_counts);
      const empty = Object.values(counts).every((count) => count === 0);
      if (empty) {
        await client.query(backup.loadBody);
        const result = await client.query(
          "UPDATE afora.storage_objects SET destination_bucket=$1, destination_key=source_key WHERE destination_key IS NULL",
          [destinationBucket]
        );
        assert.equal(result.rowCount, backup.files.length);
      }
      const verification = await verifyDatabase(client, backup);
      // Exercise the same typed relational API the application will use.
      const groups = await db.query.groups.findMany({
        with: { teams: true, groupMemberships: { with: { teamAssignments: true } } },
      });
      assert.equal(groups.length, backup.audit.table_counts["afora.groups"]);
      const users = await db.query.users.findMany({
        with: { authIdentities: true, contact: true, recoveryCode: true },
      });
      assert.equal(users.length, backup.audit.table_counts["afora.users"]);
      const scores = await db.select().from(tables.teamLeaderboard);
      assert.equal(scores.length, verification.leaderboard_participants);
      await client.query("COMMIT");
      return { imported: empty, drizzleQueriesVerified: true, ...verification };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  } finally {
    try {
      await client.query("SELECT pg_advisory_unlock(hashtext($1))", [lockKey]);
    } finally {
      client.release();
    }
  }
}

async function main() {
  config({ path: [".env.local", ".env"], quiet: true });
  if (!process.argv[2])
    throw new Error("Usage: node scripts/migrate-neon.mjs <postgres-cleaned-directory>");
  const backup = await readBackup(process.argv[2]);
  const localValidation = await readJson(join(backup.directoryPath, "postgres-validation.json"));
  assert.equal(
    localValidation.status,
    "passed",
    "The cleaned data must be validated locally first"
  );
  assert.deepEqual(localValidation.tableCounts, backup.audit.table_counts);
  const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const region = process.env.AWS_REGION;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  if (!connectionString || !endpoint || !region || !accessKeyId || !secretAccessKey)
    throw new Error("Neon database or Storage credentials are missing");
  const pool = new Pool({ connectionString });
  const storage = new S3Client({
    endpoint,
    region,
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
  });
  try {
    const target = await pool.query("SELECT current_database() AS database");
    await inspectTargetDatabase(pool, backup);
    console.log(
      `Migrating Neon branch ${process.env.NEON_BRANCH || "configured branch"} database ${target.rows[0].database} and bucket ${destinationBucket}`
    );
    const storageResult = await uploadStorage(storage, backup.files);
    const databaseResult = await applyDatabase(pool, backup);
    const report = {
      status: "passed",
      completedAt: new Date().toISOString(),
      branch: process.env.NEON_BRANCH,
      database: target.rows[0].database,
      storage: storageResult,
      postgres: databaseResult,
    };
    await writeFile(
      join(backup.directoryPath, "neon-migration-report.json"),
      `${JSON.stringify(report, null, 2)}\n`,
      { mode: 0o600 }
    );
    console.log(JSON.stringify(report, null, 2));
  } finally {
    storage.destroy();
    await pool.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error("Neon migration failed:", error.message);
    process.exitCode = 1;
  });
}
