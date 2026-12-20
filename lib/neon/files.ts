import "server-only";
import { insertStorageObject, registerStorageObject } from "@/lib/server/data/files";
import { createHash, randomUUID } from "node:crypto";
import { GetObjectCommand, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getNeonStorage } from "./storage";
import { storageObjects } from "@/database/postgres/drizzle-schema";

export const bucket = "uploads";
export const maxUploadBytes = 10 * 1024 * 1024;
export function safeFilename(name: string) {
  return (
    name
      .split(/[\\/]/)
      .at(-1)
      ?.replace(/[\u0000-\u001f\u007f]/g, "_")
      .slice(0, 200) || "file"
  );
}
export function newUploadKey(prefix: string, name: string) {
  return `${prefix}/${randomUUID()}/${safeFilename(name)}`;
}
export async function createUploadUrl(key: string, contentType: string, size: number) {
  if (!Number.isSafeInteger(size) || size < 1 || size > maxUploadBytes)
    throw new Error("File must be 10 MB or smaller");
  return getSignedUrl(
    getNeonStorage(),
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType || "application/octet-stream",
      ContentLength: size,
      IfNoneMatch: "*",
    }),
    { expiresIn: 300 }
  );
}
export async function registerUpload(key: string, expectedSize: number, expectedType?: string) {
  if (!Number.isSafeInteger(expectedSize) || expectedSize < 1 || expectedSize > maxUploadBytes)
    throw new Error("Invalid file size");
  const result = await getNeonStorage().send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (result.ContentLength !== expectedSize || !result.Body)
    throw new Error("Uploaded file size does not match");
  if (expectedType && result.ContentType !== expectedType)
    throw new Error("Uploaded file type does not match");
  const bytes = Buffer.from(await result.Body.transformToByteArray());
  if (bytes.length !== expectedSize) throw new Error("Uploaded file size does not match");
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  return registerStorageObject({
    destinationBucket: bucket,
    destinationKey: key,
    sizeBytes: bytes.length,
    sha256,
    contentType: expectedType || result.ContentType || "application/octet-stream",
  });
}
export async function storeFile(key: string, bytes: Buffer, contentType: string) {
  await getNeonStorage().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: bytes,
      ContentType: contentType,
      IfNoneMatch: "*",
    })
  );
  try {
    return await insertStorageObject({
      destinationBucket: bucket,
      destinationKey: key,
      sizeBytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      contentType,
    });
  } catch (error) {
    await getNeonStorage()
      .send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
      .catch(console.error);
    throw error;
  }
}
export async function readStorageObjectBytes(object: typeof storageObjects.$inferSelect) {
  if (!object.destinationBucket || !object.destinationKey) throw new Error("File is unavailable");
  const result = await getNeonStorage().send(
    new GetObjectCommand({
      Bucket: object.destinationBucket,
      Key: object.destinationKey,
    })
  );
  if (!result.Body) throw new Error("File is unavailable");
  return Buffer.from(await result.Body.transformToByteArray());
}
export async function signedDownload(
  object: typeof storageObjects.$inferSelect,
  filename?: string
) {
  if (!object.destinationBucket || !object.destinationKey) throw new Error("File is unavailable");
  return getSignedUrl(
    getNeonStorage(),
    new GetObjectCommand({
      Bucket: object.destinationBucket,
      Key: object.destinationKey,
      ...(filename
        ? {
            ResponseContentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(safeFilename(filename))}`,
          }
        : {}),
    }),
    { expiresIn: 300 }
  );
}
