import { mkdir, writeFile, readFile, rm } from "node:fs/promises";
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

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

type DocKind = { ext: RegExp; type: string; magic: (b: Buffer) => boolean };

/** Allowed resume/profile document types, matched by extension AND magic bytes. */
const DOC_KINDS: DocKind[] = [
  { ext: /\.pdf$/i, type: "application/pdf", magic: (b) => b.length >= 4 && b.toString("ascii", 0, 4) === "%PDF" },
  {
    ext: /\.docx$/i,
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    // DOCX is a ZIP: "PK\x03\x04" (or empty/spanned archive variants).
    magic: (b) => b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05 || b[2] === 0x07),
  },
  {
    ext: /\.docx?$/i,
    type: "application/msword",
    // Legacy .doc is an OLE compound file: D0 CF 11 E0 A1 B1 1A E1.
    magic: (b) =>
      b.length >= 8 &&
      b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0 &&
      b[4] === 0xa1 && b[5] === 0xb1 && b[6] === 0x1a && b[7] === 0xe1,
  },
];

/**
 * Validate an uploaded document (resume / LinkedIn PDF) by extension, size, and
 * magic bytes, so arbitrary content (HTML/SVG/EXE) can't be stored or emailed.
 * Returns an error message, or null when the file is acceptable.
 */
export function validateDocUpload(filename: string, bytes: Buffer): string | null {
  if (bytes.length === 0) return "file is empty";
  if (bytes.length > MAX_UPLOAD_BYTES) return "file too large (5MB max)";
  const byExt = DOC_KINDS.filter((k) => k.ext.test(filename));
  if (byExt.length === 0) return "unsupported file type (PDF, DOC, or DOCX only)";
  if (!byExt.some((k) => k.magic(bytes))) return "file content does not match its extension";
  return null;
}

/** Validate an optional LinkedIn profile URL. Returns href, null (absent), or "invalid". */
export function normalizeLinkedInUrl(url: string | null | undefined): string | null | "invalid" {
  if (!url || !url.trim()) return null;
  try {
    const u = new URL(url.trim());
    if (u.protocol !== "https:") return "invalid";
    if (!/(^|\.)linkedin\.com$/i.test(u.hostname)) return "invalid";
    return u.href;
  } catch {
    return "invalid";
  }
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

/** Delete a stored file (S3 or local). Best-effort; never throws. */
export async function deleteUserFile(storedPath: string | null | undefined): Promise<void> {
  if (!storedPath) return;
  const sep = storedPath.indexOf(":");
  const scheme = sep >= 0 ? storedPath.slice(0, sep) : "";
  const key = sep >= 0 ? storedPath.slice(sep + 1) : storedPath;
  try {
    if (scheme === "s3") {
      if (!process.env.S3_BUCKET) return;
      const { S3Client, DeleteObjectCommand } = await import("@aws-sdk/client-s3");
      const s3 = new S3Client({ region: process.env.AWS_REGION });
      await s3.send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
      return;
    }
    await rm(path.join(process.cwd(), ".uploads", key), { force: true });
  } catch {
    // best effort - deletion failures shouldn't block account removal
  }
}

/** Extract text from an uploaded PDF (stub: real impl would use a PDF parser). */
export async function extractPdfText(_bytes: Buffer): Promise<string> {
  // The shell build does not parse PDFs; the AI review falls back to its mock
  // highlights. Wire a real parser (e.g. pdf-parse) during the contest window.
  return "";
}
