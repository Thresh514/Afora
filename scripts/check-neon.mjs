import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { config } from "dotenv";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { sql } from "drizzle-orm";
import { getNeonDb, getNeonPool } from "../lib/neon/db.ts";
import { getNeonStorage } from "../lib/neon/storage.ts";

config({ path: [".env.local", ".env"], quiet: true });

const db = getNeonDb();
try {
  const result = await db.execute(sql`SELECT 1 AS connected`);
  assert.equal(result.rows[0]?.connected, 1);
  console.log("Postgres: SELECT 1 returned 1");
} finally {
  await getNeonPool().end();
}

const storage = getNeonStorage();
const bucket = "uploads";
const key = `health-checks/${randomUUID()}.txt`;
const payload = `Afora Neon setup ${randomUUID()}`;

try {
  await storage.send(
    new PutObjectCommand({ Bucket: bucket, Key: key, Body: payload, ContentType: "text/plain" })
  );
  const response = await storage.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  assert.equal(await response.Body?.transformToString(), payload);
  console.log("Object Storage: uploaded and read matching content from uploads");
} finally {
  try {
    await storage.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    console.log("Object Storage: removed temporary test object");
  } finally {
    storage.destroy();
  }
}
