import { reviewProfile } from "@/lib/ai/review";
import { getProfile } from "@/lib/auth/user";
import { exec } from "@/lib/db/client";
import { json, withUser } from "@/lib/http";
import { extractPdfText, storeUserFile } from "@/lib/storage/files";

/**
 * Onboarding step 2 / Settings: save the LinkedIn URL + "Save to PDF" export,
 * then run the AI profile review (fixes + highlights). Skippable.
 */
export const POST = withUser(async (user, req) => {
  const form = await req.formData();
  const linkedinUrl = (form.get("linkedin_url") as string | null) ?? null;
  const file = form.get("file");

  let pdfPath: string | null = null;
  let text = "";
  if (file instanceof File) {
    const bytes = Buffer.from(await file.arrayBuffer());
    pdfPath = await storeUserFile(user.id, file.name, bytes);
    text = await extractPdfText(bytes);
  }

  const review = await reviewProfile(user.id, `${linkedinUrl ?? ""}\n${text}`);

  await exec(
    `update profiles set linkedin_url = coalesce($2, linkedin_url),
       linkedin_pdf_path = coalesce($3, linkedin_pdf_path),
       profile_review = $4,
       onboarding_step = case when onboarding_step = 'linkedin' then 'roles' else onboarding_step end,
       updated_at = now()
     where user_id = $1`,
    [user.id, linkedinUrl, pdfPath, JSON.stringify(review)],
  );
  return json({ review, profile: await getProfile(user.id) });
});
