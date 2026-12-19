import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";
import dotenv from "dotenv";
import { GoogleAuth } from "google-auth-library";
import { Storage } from "@google-cloud/storage";

dotenv.config({ quiet: true });

function objectKey(metadata) {
  return JSON.stringify([metadata.name, String(metadata.generation)]);
}

function storageReference(value, bucket) {
  if (/^(tasksSubmission|backgroundImages|team_analysis)\//.test(value)) {
    return { bucket, name: value };
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  const parts = url.pathname.split("/");
  if (url.protocol === "gs:") {
    return { bucket: url.hostname, name: decodeURIComponent(url.pathname.slice(1)) };
  }
  if (url.hostname === "firebasestorage.googleapis.com" && parts[2] === "b" && parts[4] === "o") {
    return {
      bucket: decodeURIComponent(parts[3]),
      name: decodeURIComponent(parts.slice(5).join("/")),
    };
  }
  if (url.hostname === "storage.googleapis.com") {
    return {
      bucket: decodeURIComponent(parts[1]),
      name: decodeURIComponent(parts.slice(2).join("/")),
    };
  }
  if (url.hostname.endsWith(".storage.googleapis.com")) {
    return {
      bucket: url.hostname.slice(0, -".storage.googleapis.com".length),
      name: decodeURIComponent(url.pathname.slice(1)),
    };
  }
  return null;
}

function fieldReferences(fields, bucket, path = []) {
  const references = [];
  for (const [field, value] of Object.entries(fields)) {
    const fieldPath = [...path, field];
    if (value.stringValue !== undefined) {
      const reference = storageReference(value.stringValue, bucket);
      if (reference) references.push({ ...reference, fieldPath });
    }
    if (value.mapValue)
      references.push(...fieldReferences(value.mapValue.fields ?? {}, bucket, fieldPath));
    if (value.arrayValue)
      references.push(...fieldReferences(value.arrayValue.values ?? [], bucket, fieldPath));
  }
  return references;
}

function identityFields(fields, id, names, path = []) {
  const matches = [];
  for (const [field, value] of Object.entries(fields)) {
    const fieldPath = [...path, field];
    if (value.stringValue === id && names.has(field)) matches.push(fieldPath);
    if (value.mapValue)
      matches.push(...identityFields(value.mapValue.fields ?? {}, id, names, fieldPath));
    if (value.arrayValue)
      matches.push(...identityFields(value.arrayValue.values ?? [], id, names, fieldPath));
  }
  return matches;
}

function historicalRecords(documents, collection, id) {
  const names = new Set(
    collection === "projects" ? ["project_id", "projectId", "projId"] : ["task_id", "taskId"]
  );
  return documents.flatMap((doc) => {
    if (!doc.createTime) return [];
    const record = doc.name.split("/");
    const matches = identityFields(doc.fields ?? {}, id, names).map((fieldPath) => ({
      document: doc.name,
      fieldPath,
      method: "historical_id_field",
    }));
    if (collection === "projects" && record.at(-2) === "projs" && record.at(-1) === id) {
      matches.push({ document: doc.name, method: "historical_project_membership_id" });
    }
    return matches;
  });
}

export async function reconcile(documents, manifest, storageDir) {
  const byName = new Map(documents.map((doc) => [doc.name, doc]));
  const liveObjects = manifest.objects.filter((object) => object.live);
  const byObject = new Map(liveObjects.map((object) => [object.metadata.name, object]));
  const references = documents.flatMap((doc) =>
    fieldReferences(doc.fields ?? {}, manifest.bucket).map((reference) => {
      const object = reference.bucket === manifest.bucket && byObject.get(reference.name);
      return {
        document: doc.name,
        ...reference,
        status: object
          ? "matched"
          : reference.bucket === manifest.bucket
            ? "missing_object"
            : "other_bucket",
        localPath: object ? object.localPath : null,
      };
    })
  );

  const associations = liveObjects.map((object) => {
    const name = object.metadata.name;
    const [prefix, id] = name.split("/");
    const matches = references
      .filter((reference) => reference.status === "matched" && reference.name === name)
      .map(({ document, fieldPath }) => ({ document, fieldPath, method: "field" }));

    if (prefix === "tasksSubmission" || prefix === "team_analysis") {
      const collection = prefix === "tasksSubmission" ? "tasks" : "projects";
      for (const doc of documents) {
        const segments = doc.name.split("/");
        if (!doc.createTime || segments.at(-2) !== collection || segments.at(-1) !== id) continue;
        if (matches.some((match) => match.document === doc.name)) continue;
        const parent = byName.get(segments.slice(0, -2).join("/"));
        matches.push({
          document: doc.name,
          method: collection === "tasks" ? "task_id_in_storage_path" : "project_id_in_storage_path",
          ...(collection === "tasks" && { stageExists: Boolean(parent?.createTime) }),
        });
      }
    }
    const historicalMatches =
      !matches.length && (prefix === "tasksSubmission" || prefix === "team_analysis")
        ? historicalRecords(documents, prefix === "team_analysis" ? "projects" : "tasks", id)
        : [];
    return { name, localPath: object.localPath, matches, historicalMatches };
  });

  // Team analyses preserve member emails even when their project document was deleted.
  const usersByEmail = new Map();
  for (const doc of documents) {
    const segments = doc.name.split("/");
    if (!doc.createTime || segments.at(-2) !== "users") continue;
    const emails = new Set(
      [segments.at(-1), doc.fields?.email?.stringValue]
        .filter((email) => email?.includes("@"))
        .map((email) => email.trim().toLowerCase())
    );
    for (const email of emails) {
      if (!usersByEmail.has(email)) usersByEmail.set(email, []);
      usersByEmail.get(email).push(doc.name);
    }
  }
  const historicalProjectAnalyses = [];
  for (const association of associations) {
    const [prefix, projectId] = association.name.split("/");
    if (prefix !== "team_analysis" || association.matches.length) continue;
    const object = byObject.get(association.name);
    const evidence = {
      projectId,
      name: association.name,
      localPath: association.localPath,
      historicalMatches: association.historicalMatches,
      members: [],
    };
    try {
      const bytes = await readFile(join(storageDir, association.localPath));
      const analysis = JSON.parse(
        object.metadata.contentEncoding === "gzip" ? gunzipSync(bytes) : bytes
      );
      evidence.members = (analysis.member_analyses ?? []).flatMap((member, index) => {
        if (typeof member.member_email !== "string" || !member.member_email.includes("@"))
          return [];
        return [
          {
            analysisMemberIndex: index,
            email: member.member_email,
            userDocuments: usersByEmail.get(member.member_email.trim().toLowerCase()) ?? [],
          },
        ];
      });
    } catch (error) {
      evidence.analysisError = error.message;
    }
    historicalProjectAnalyses.push(evidence);
  }
  const historicalMembers = historicalProjectAnalyses.flatMap((analysis) => analysis.members);

  return {
    firestoreReadTime: manifest.firestoreReadTime,
    storageListedAt: manifest.listedAt,
    summary: {
      references: references.length,
      matchedReferences: references.filter((reference) => reference.status === "matched").length,
      missingReferences: references.filter((reference) => reference.status === "missing_object")
        .length,
      otherBucketReferences: references.filter((reference) => reference.status === "other_bucket")
        .length,
      matchedObjects: associations.filter((object) => object.matches.length > 0).length,
      historicalIdMatches: associations.filter((object) => object.historicalMatches.length > 0)
        .length,
      unmatchedObjects: associations.filter(
        (object) => !object.matches.length && !object.historicalMatches.length
      ).length,
      attachmentsUnderMissingStages: associations.filter((object) =>
        object.matches.some((match) => match.stageExists === false)
      ).length,
      historicalProjectAnalyses: historicalProjectAnalyses.length,
      historicalMemberEntries: historicalMembers.length,
      historicalMembersMatched: historicalMembers.filter(
        (member) => member.userDocuments.length > 0
      ).length,
    },
    references,
    associations,
    historicalProjectAnalyses,
  };
}

async function main() {
  if (!process.argv[2])
    throw new Error("Usage: node scripts/dump-storage.mjs <firestore-dump-directory>");
  const firestoreDir = resolve(process.argv[2]);
  const firestoreManifest = JSON.parse(await readFile(join(firestoreDir, "manifest.json"), "utf8"));
  const firestoreData = await readFile(join(firestoreDir, "documents.ndjson"));
  if (createHash("sha256").update(firestoreData).digest("hex") !== firestoreManifest.sha256) {
    throw new Error("Firestore dump checksum does not match its manifest");
  }
  const documents = firestoreData.toString("utf8").split("\n").filter(Boolean).map(JSON.parse);
  const credentials = process.env.SERVICE_ACCOUNT_KEY_BASE64
    ? JSON.parse(Buffer.from(process.env.SERVICE_ACCOUNT_KEY_BASE64, "base64").toString("utf8"))
    : JSON.parse(await readFile("service_key.json", "utf8"));
  const projectId = credentials.project_id;
  const bucketName = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  if (
    !bucketName ||
    projectId !== firestoreManifest.projectId ||
    (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID !== projectId)
  ) {
    throw new Error("Storage and Firestore project configuration must match");
  }

  const authClient = await new GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/devstorage.read_only"],
  }).getClient();
  const storage = new Storage({ projectId, authClient });
  const bucket = storage.bucket(bucketName);
  const listedAt = new Date().toISOString();
  const [liveFiles] = await bucket.getFiles();
  const [allVersions] = await bucket.getFiles({ versions: true });
  const liveKeys = new Set(liveFiles.map((file) => objectKey(file.metadata)));
  const files = new Map(
    [...allVersions, ...liveFiles].map((file) => [objectKey(file.metadata), file.metadata])
  );

  let bucketMetadata = null;
  try {
    [bucketMetadata] = await bucket.getMetadata();
  } catch (error) {
    console.log(`Bucket metadata unavailable: ${error.code ?? "unknown error"}`);
  }
  let softDeleted = { status: "listed", objects: [] };
  try {
    const [deletedFiles] = await bucket.getFiles({ softDeleted: true });
    softDeleted.objects = deletedFiles.map((file) => file.metadata);
  } catch (error) {
    if (error.code !== 400 && error.code !== 403) throw error;
    softDeleted = { status: "unavailable", errorCode: error.code, objects: [] };
  }
  console.log(
    `Listed ${liveFiles.length} live objects, ${files.size - liveFiles.length} additional versions, ${softDeleted.objects.length} soft-deleted entries`
  );

  const outputDir = join(firestoreDir, `storage-${listedAt.replace(/[:.]/g, "-")}`);
  const partialDir = `${outputDir}.partial`;
  await mkdir(partialDir, { mode: 0o700 });
  await mkdir(join(partialDir, "objects"), { mode: 0o700 });
  const objects = [];
  for (const [key, metadata] of files) {
    if (!Number.isSafeInteger(Number(metadata.generation)))
      throw new Error("Object generation exceeds safe integer precision");
    const identifier = createHash("sha256").update(key).digest("hex");
    let filename = basename(metadata.name).replace(/[\u0000-\u001f<>:"\\|?*]/g, "_");
    if (!filename || filename === "." || filename === ".." || Buffer.byteLength(filename) > 200)
      filename = "object";
    const localPath = join("objects", identifier, filename);
    const destination = join(partialDir, localPath);
    await mkdir(join(partialDir, "objects", identifier), { mode: 0o700 });
    const source = bucket.file(metadata.name, { generation: metadata.generation });
    await pipeline(
      source.createReadStream({ validation: "crc32c", decompress: false }),
      createWriteStream(destination, { flags: "wx", mode: 0o600 })
    );

    const sha = createHash("sha256");
    const md5 = createHash("md5");
    const crc = storage.crc32cGenerator();
    let bytes = 0;
    for await (const chunk of createReadStream(destination)) {
      sha.update(chunk);
      md5.update(chunk);
      crc.update(chunk);
      bytes += chunk.length;
    }
    if (
      BigInt(bytes) !== BigInt(metadata.size) ||
      (metadata.crc32c && crc.toString() !== metadata.crc32c) ||
      (metadata.md5Hash && md5.digest("base64") !== metadata.md5Hash)
    ) {
      throw new Error(`Object checksum mismatch (${identifier})`);
    }
    objects.push({
      metadata,
      live: liveKeys.has(key),
      localPath,
      sha256: sha.digest("hex"),
      bytes,
    });
    console.log(`Verified ${objects.length}/${files.size} objects`);
  }

  const [finalFiles] = await bucket.getFiles({ versions: true });
  const finalKeys = new Set(finalFiles.map((file) => objectKey(file.metadata)));
  const [finalLive] = await bucket.getFiles();
  const finalLiveKeys = new Set(finalLive.map((file) => objectKey(file.metadata)));
  const unchanged =
    finalKeys.size === files.size &&
    [...files.keys()].every((key) => finalKeys.has(key)) &&
    finalLiveKeys.size === liveKeys.size &&
    [...liveKeys].every((key) => finalLiveKeys.has(key));
  if (!unchanged)
    throw new Error(
      "Bucket generations changed during download; retry the export for a consistent inventory"
    );

  const manifest = {
    projectId,
    bucket: bucketName,
    listedAt,
    completedAt: new Date().toISOString(),
    firestoreReadTime: firestoreManifest.readTime,
    firestoreSha256: firestoreManifest.sha256,
    bucketMetadata,
    liveObjectCount: liveFiles.length,
    objectCount: objects.length,
    totalBytes: objects.reduce((sum, object) => sum + object.bytes, 0),
    softDeleted,
    objects,
  };
  const reconciliation = await reconcile(documents, manifest, partialDir);
  for (const [name, content] of [
    ["manifest.json", manifest],
    ["firestore-links.json", reconciliation],
  ]) {
    await writeFile(join(partialDir, name), `${JSON.stringify(content, null, 2)}\n`, {
      flag: "wx",
      mode: 0o600,
    });
  }
  await rename(partialDir, outputDir);
  console.log(
    JSON.stringify(
      {
        outputDir,
        objectCount: manifest.objectCount,
        totalBytes: manifest.totalBytes,
        ...reconciliation.summary,
      },
      null,
      2
    )
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error("Storage export failed:", error.message);
    process.exitCode = 1;
  });
}
