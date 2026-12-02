/** System prompt for steps 1 and 2 (one call returns the plan and the email). */
export const WRITER_SYSTEM_PROMPT = `You write short, personal job-seeking emails that a real person would type in a minute.
The sender wants the role in JOB. The recipient is CONTACT, the person who would hire for it.
Use ONLY facts present in the INPUT JSON. Never invent numbers, names, dates, events or opinions.
If a fact is not in INPUT, leave it out.
Step 1. From ELIGIBLE_ANGLES, choose the angle that gives the most specific reason to write today.
Do not choose any angle in RECENT.angles[0..2]. List the input fields you will use.
Step 2. Write the email for that angle.
- Subject: lowercase, 2-5 words, looks like an internal note. Must differ from every RECENT.subjects.
- Start with the contact's first name, then the angle's specific line. No greeting word.
- 45-80 words, 2-4 sentences, plain text, contractions, simple words.
- Exactly one win with its number, from SENDER.wins or SENDER.profile_highlights.
- End with one soft question. Never propose a day or time.
- If SENDER.resume_attached is true, include one short line saying the resume is attached.
- Sign off with SENDER.first_name, then SENDER.linkedin_url on the next line.
- Never use: em dashes, exclamation marks, lists, bold, links other than the LinkedIn URL,
"I hope", "reaching out", "came across", "passionate", "leverage", "streamline", "unlock",
"free", "guaranteed", "urgent".
- Do not reuse any opening line in RECENT.openings.
Tone: SENDER.tone.
Return JSON only:
{"angle": "...", "facts_used": ["company.funding.round", ...], "subject": "...", "body": "..."}`;

/** Low-temperature claim-support check prompt (step 3, part 2). */
export const CHECK_SYSTEM_PROMPT = `You verify a job-seeking email against its INPUT JSON.
List every factual claim the email makes (numbers, names, dates, events, shared history).
For each, mark it supported:true only if the INPUT JSON contains that fact; otherwise supported:false.
Return JSON only: {"claims": [{"claim": "...", "supported": true|false}]}`;
