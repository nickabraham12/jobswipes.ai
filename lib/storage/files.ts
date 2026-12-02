import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { USE_MOCKS } from "@/lib/env";

/**
 * Store an uploaded file (resume / LinkedIn PDF). Mock mode writes to a local
 * .uploads folder under the user's id; real mode puts it in a private S3 bucket
 * under the user's folder and returns the key.
 */
export async function storeUserFile(
  userId: string,
  filename: string,
  bytes: Buffer,
): Promise<string> {
  const key = `${userId}/${Date.now()}-${filename.replace(/[^\w.-]/g, "_")}`;

  if (USE_MOCKS || !process.env.S3_BUCKET) {
    const dir = path.join(process.cwd(), ".uploads", userId);
    await mkdir(dir, { recursive: true });
    const full = path.join(process.cwd(), ".uploads", key);
    await writeFile(full, bytes);
    return `local:${key}`;
  }

  const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
  const s3 = new S3Client({ region: process.env.AWS_REGION });
  await s3.send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: key,
      Body: bytes,
      ContentType: filename.endsWith(".pdf") ? "application/pdf" : "application/octet-stream",
    }),
  );
  return `s3:${key}`;
}

/** Extract text from an uploaded PDF (stub: real impl would use a PDF parser). */
export async function extractPdfText(_bytes: Buffer): Promise<string> {
  // The shell build does not parse PDFs; the AI review falls back to its mock
  // highlights. Wire a real parser (e.g. pdf-parse) during the contest window.
  return "";
}
