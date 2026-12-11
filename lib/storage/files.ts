import { mkdir, writeFile, readFile } from "node:fs/promises";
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

function contentTypeFor(filename: string): string {
  const f = filename.toLowerCase();
  if (f.endsWith(".pdf")) return "application/pdf";
  if (f.endsWith(".docx")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (f.endsWith(".doc")) return "application/msword";
  return "application/octet-stream";
}

/**
 * Read back a file previously stored with storeUserFile, from the same place it
 * was written (private S3 in prod, local .uploads otherwise). Returns the bytes
 * plus a clean filename + content type for attaching to an email. Null if it
 * can't be found. The send workflow runs in the worker, so this must read from
 * shared storage (S3), not the web container's local disk.
 */
export async function readUserFile(
  storedPath: string,
): Promise<{ bytes: Buffer; filename: string; contentType: string } | null> {
  const sep = storedPath.indexOf(":");
  const scheme = sep >= 0 ? storedPath.slice(0, sep) : "";
  const key = sep >= 0 ? storedPath.slice(sep + 1) : storedPath;
  const filename = (key.split("/").pop() ?? "resume").replace(/^\d+-/, "") || "resume";
  const contentType = contentTypeFor(filename);

  try {
    if (scheme === "s3") {
      if (!process.env.S3_BUCKET) return null;
      const { S3Client, GetObjectCommand } = await import("@aws-sdk/client-s3");
      const s3 = new S3Client({ region: process.env.AWS_REGION });
      const out = await s3.send(new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
      if (!out.Body) return null;
      const bytes = Buffer.from(await out.Body.transformToByteArray());
      return { bytes, filename, contentType };
    }
    const full = path.join(process.cwd(), ".uploads", key);
    return { bytes: await readFile(full), filename, contentType };
  } catch {
    return null;
  }
}

/** Extract text from an uploaded PDF (stub: real impl would use a PDF parser). */
export async function extractPdfText(_bytes: Buffer): Promise<string> {
  // The shell build does not parse PDFs; the AI review falls back to its mock
  // highlights. Wire a real parser (e.g. pdf-parse) during the contest window.
  return "";
}
