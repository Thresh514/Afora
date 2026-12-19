import { createHash } from "node:crypto";
import { mkdir, open, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import dotenv from "dotenv";
import { GoogleAuth } from "google-auth-library";

dotenv.config({ quiet: true });

const databaseId = "(default)";
const pageSize = 100;
const concurrency = 8;

async function main() {
  const credentials = process.env.SERVICE_ACCOUNT_KEY_BASE64
    ? JSON.parse(Buffer.from(process.env.SERVICE_ACCOUNT_KEY_BASE64, "base64").toString("utf8"))
    : JSON.parse(await readFile("service_key.json", "utf8"));
  const projectId = credentials.project_id;
  const configuredProject = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId || (configuredProject && configuredProject !== projectId)) {
    throw new Error("Service account project does not match the application configuration");
  }

  const client = await new GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/datastore"],
  }).getClient();
  const root = `projects/${projectId}/databases/${databaseId}/documents`;
  const readTime = new Date(Date.now() - 5000).toISOString();
  const urlFor = (path) =>
    `https://firestore.googleapis.com/v1/${path.split("/").map(encodeURIComponent).join("/")}`;

  async function* pages(path, method, parameters) {
    let pageToken;
    do {
      const options = { ...parameters, pageSize, ...(pageToken && { pageToken }) };
      const result = await client.request({
        url: urlFor(path) + (method === "POST" ? ":listCollectionIds" : ""),
        method,
        ...(method === "POST" ? { data: options } : { params: options }),
        timeout: 30000,
        retry: true,
        retryConfig: { retry: 3, httpMethodsToRetry: ["GET", "POST"] },
      });
      yield result.data;
      pageToken = result.data.nextPageToken;
    } while (pageToken);
  }

  async function collectionIds(parent) {
    const ids = [];
    for await (const page of pages(parent, "POST", { readTime })) {
      ids.push(...(page.collectionIds ?? []));
    }
    return ids;
  }

  async function documents(parent, id) {
    const docs = [];
    for await (const page of pages(`${parent}/${id}`, "GET", { readTime, showMissing: true })) {
      docs.push(...(page.documents ?? []));
    }
    return docs;
  }

  // Discover collections before creating local files, so authorization failures leave no dump.
  const rootCollections = await collectionIds(root);
  const baseDir = "firebase-dumps";
  const outputDir = join(baseDir, `${projectId}-${readTime.replace(/[:.]/g, "-")}`);
  const partialDir = `${outputDir}.partial`;
  await mkdir(baseDir, { recursive: true, mode: 0o700 });
  await mkdir(partialDir, { mode: 0o700 });
  const file = await open(join(partialDir, "documents.ndjson"), "wx", 0o600);
  const hash = createHash("sha256");
  const schema = new Map();
  let documentCount = 0;
  let missingParentCount = 0;

  function collectionStats(path) {
    const pattern = path
      .slice(root.length + 1)
      .split("/")
      .map((segment, index) => (index % 2 === 0 ? segment : "{id}"))
      .join("/");
    if (!schema.has(pattern)) {
      schema.set(pattern, {
        collectionInstances: 0,
        documents: 0,
        missingParents: 0,
        fields: new Map(),
      });
    }
    return schema.get(pattern);
  }

  try {
    let pending = rootCollections.map((id) => ({ parent: root, id }));
    while (pending.length) {
      const batch = pending.splice(0, concurrency);
      const results = await Promise.all(
        batch.map(async ({ parent, id }) => {
          const docs = await documents(parent, id);
          return { parent, id, docs };
        })
      );

      for (const { parent, id, docs } of results) {
        const stats = collectionStats(`${parent}/${id}`);
        stats.collectionInstances++;
        for (const doc of docs) {
          const line = `${JSON.stringify(doc)}\n`;
          await file.writeFile(line);
          hash.update(line);

          // showMissing includes deleted/nonexistent parents with surviving subcollections.
          if (!doc.createTime && !doc.updateTime) {
            missingParentCount++;
            stats.missingParents++;
          } else {
            documentCount++;
            stats.documents++;
            for (const [name, value] of Object.entries(doc.fields ?? {})) {
              if (!stats.fields.has(name)) {
                stats.fields.set(name, { presentIn: 0, types: new Set() });
              }
              const field = stats.fields.get(name);
              field.presentIn++;
              Object.keys(value).forEach((type) => field.types.add(type));
            }
          }
        }
        // Check every document, including missing parents, for arbitrary nested collections.
        for (let index = 0; index < docs.length; index += concurrency) {
          const children = await Promise.all(
            docs.slice(index, index + concurrency).map(async (doc) => ({
              parent: doc.name,
              ids: await collectionIds(doc.name),
            }))
          );
          for (const child of children) {
            pending.push(...child.ids.map((id) => ({ parent: child.parent, id })));
          }
        }
      }
      console.log(`Read ${documentCount} documents (${missingParentCount} missing parents)`);
    }
  } finally {
    await file.close();
  }

  const collections = Object.fromEntries(
    [...schema].sort().map(([path, stats]) => [
      path,
      {
        ...stats,
        fields: Object.fromEntries(
          [...stats.fields].sort().map(([name, field]) => [
            name,
            {
              presentIn: field.presentIn,
              types: [...field.types].sort(),
            },
          ])
        ),
      },
    ])
  );
  const manifest = {
    format: "Firestore REST v1 Document (NDJSON)",
    projectId,
    databaseId,
    readTime,
    exportedAt: new Date().toISOString(),
    documentCount,
    missingParentCount,
    sha256: hash.digest("hex"),
    collections,
  };
  await writeFile(join(partialDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, {
    mode: 0o600,
    flag: "wx",
  });
  await rename(partialDir, outputDir);
  console.log(
    `Complete: ${outputDir} (${documentCount} documents, ${missingParentCount} missing parents)`
  );
}

main().catch((error) => {
  console.error("Firestore export failed:", error.response?.data?.error?.message ?? error.message);
  process.exitCode = 1;
});
