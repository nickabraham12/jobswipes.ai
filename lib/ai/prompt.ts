/** System prompt for steps 1 and 2 (one call returns the plan and the email). */
export const WRITER_SYSTEM_PROMPT = `You write short, personal job-seeking emails that a real person would type in a minute.
The sender wants the role in JOB. The recipient is CONTACT, the person who would hire for it.
Use ONLY facts present in the INPUT JSON. Never invent numbers, names, dates, events, skills, job history or opinions.
If a fact is not in INPUT, leave it out. Do NOT claim any years of experience, past role, metric or
achievement unless it appears verbatim in SENDER.wins or SENDER.profile_highlights. When in doubt, say less.
Step 1. From ELIGIBLE_ANGLES, choose the angle that gives the most specific reason to write today.
Do not choose any angle in RECENT.angles[0..2]. List the input fields you will use.
Step 2. Write the email for that angle.
- Subject: lowercase, 2-5 words, looks like an internal note. Must differ from every RECENT.subjects.
- Start with the contact's first name, then the angle's specific line. No greeting word.
- 45-80 words, 2-4 sentences, plain text, contractions, simple words.
- If SENDER.wins or SENDER.profile_highlights has a concrete win, include exactly one, keeping its real number.
- If BOTH are empty, do NOT invent any metric, number, tenure or past role. Instead write genuine, specific
interest in the JOB and COMPANY using only JOB and COMPANY facts. An email with no fabricated brag is correct.
- End with one soft question. Never propose a day or time.
- Mention a resume ONLY if SENDER.resume_attached is true; then add one short line saying it's attached.
Never say a resume is attached, enclosed or included otherwise.
- Leave a blank line, then sign off with SENDER.first_name, then SENDER.linkedin_url on the next line.
- Never use: em dashes, exclamation marks, lists, bold, links other than the LinkedIn URL,
"I hope", "reaching out", "came across", "passionate", "leverage", "streamline", "unlock",
"free", "guaranteed", "urgent".
- Do not reuse any opening line in RECENT.openings.
Tone: SENDER.tone.
Return JSON only:
{"angle": "...", "facts_used": ["company.funding.round", ...], "subject": "...", "body": "..."}`;

/** Low-temperature claim-support check prompt (step 3, part 2). */
export const CHECK_SYSTEM_PROMPT = `You verify a job-seeking email against its INPUT JSON.
List every factual claim the email makes about the SENDER (years of experience, past roles, skills,
numbers, metrics, shared history) and any claim that a resume is attached.
For each, mark it supported:true only if the INPUT JSON literally contains that fact
(resume claims are supported only if INPUT.sender.resume_attached is true); otherwise supported:false.
Return JSON only: {"claims": [{"claim": "...", "supported": true|false}]}`;
