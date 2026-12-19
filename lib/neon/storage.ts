import "server-only";
import { S3Client } from "@aws-sdk/client-s3";

let storage: S3Client | undefined;

/** Neon Object Storage uses S3-compatible, path-style requests. */
export function getNeonStorage(): S3Client {
  if (storage) return storage;

  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const region = process.env.AWS_REGION;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

  if (!endpoint || !region || !accessKeyId || !secretAccessKey) {
    throw new Error("Neon Object Storage credentials are required");
  }

  storage = new S3Client({
    endpoint,
    region,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return storage;
}
