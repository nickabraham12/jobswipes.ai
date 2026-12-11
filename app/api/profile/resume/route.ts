import { exec } from "@/lib/db/client";
import { json, error, withUser } from "@/lib/http";
import { storeUserFile, validateDocUpload } from "@/lib/storage/files";

/** Upload a resume (PDF/DOC/DOCX, 5MB max). Stored privately; future sends attach it. */
export const POST = withUser(async (user, req) => {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return error(400, "file is required");

  const bytes = Buffer.from(await file.arrayBuffer());
  const invalid = validateDocUpload(file.name, bytes);
  if (invalid) return error(400, invalid);

  const path = await storeUserFile(user.id, file.name, bytes);
  await exec(`update profiles set resume_path = $2, updated_at = now() where user_id = $1`, [user.id, path]);
  return json({ ok: true, resume_path: path });
});
