/**
 * Local harness for the email writer pipeline (lib/ai/writer.ts).
 *
 * Run against the REAL OpenAI path so we can see exactly what the writer +
 * claim-check produce and whether the pipeline converges, without building a
 * Docker image or deploying:
 *
 *   $env:USE_MOCKS="false"; $env:OPENAI_API_KEY="sk-..."; npx tsx scripts/test-writer.ts
 *
 * It prints, per scenario and per run, whether writeEmail succeeded, the word
 * count, the subject/body, and the failure reason if any.
 */
import { checkEmail } from "@/lib/ai/checks";
import { writeEmail } from "@/lib/ai/writer";
import type { WriterInput, WriterOutput } from "@/lib/ai/types";

function base(overrides: Partial<WriterInput["sender"]> = {}): WriterInput {
  return {
    sender: {
      first_name: "Adarsh",
      target_roles: ["Sales Development Representative"],
      wins: [],
      profile_highlights: [],
      tone: "warm",
      linkedin_url: "https://linkedin.com/in/adarsh",
      resume_attached: false,
      ...overrides,
    },
    sender_history: { past_employers: [], schools: [], industries: [] },
    job: {
      title: "Sales Development Representative",
      company: "Dazos",
      location: "United States",
      posted_days_ago: 2,
      summary: ["Build and own outbound pipeline", "Book qualified meetings for AEs"],
    },
    contact: {
      first_name: "Jenna",
      title: "Vice President, Demand Generation",
      contact_rule: "team_leader",
      past_employers: [],
      school: null,
    },
    company: {
      employees: 120,
      one_year_growth: 0.25,
      funding: { round: "Series A", date: new Date(Date.now() - 60 * 86400000).toISOString() },
      scoops: [],
      news: [],
    },
    shared: { same_past_employer: null, same_school: null, same_industry: null },
    recent: { angles: [], subjects: [], openings: [] },
  };
}

function wc(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

const scenarios: { name: string; input: WriterInput }[] = [
  { name: "SPARSE profile (no wins, no resume)", input: base() },
  {
    name: "REAL wins present",
    input: base({
      wins: ["scaled Leadbird to $2M ARR in 18 months", "booked 400+ qualified meetings in a year"],
      profile_highlights: ["led a 6-person SDR team"],
    }),
  },
  {
    name: "HALLUCINATION-PRONE highlights (vague, numberless)",
    input: base({
      wins: [],
      profile_highlights: ["project management", "process improvements", "team leadership"],
    }),
  },
];

async function main() {
  for (const s of scenarios) {
    console.log(`\n================ ${s.name} ================`);
    for (let i = 0; i < 3; i++) {
      const r = await writeEmail(s.input, "local-test");
      if (r.ok) {
        console.log(`run ${i}: OK  (${wc(r.output.body)} words, angle=${r.output.angle})`);
        console.log(`  subject: ${r.output.subject}`);
        console.log(`  body:    ${r.output.body.replace(/\n/g, "\n           ")}`);
      } else {
        console.log(`run ${i}: FAIL -> ${r.reason}`);
      }
    }
  }

  // Deterministic check: the claim-free fallback must always pass code checks.
  const fallback: WriterOutput = {
    angle: "short",
    facts_used: [],
    subject: "sales development representative at dazos",
    body:
      "Jenna, the Sales Development Representative role at Dazos caught my eye and I wanted to connect with you directly. The team and the work look like a strong fit for where I want to take my career next, and I would be glad to share how I could help.\n\nWorth a quick chat?\n\nAdarsh\nhttps://linkedin.com/in/adarsh",
  };
  console.log("\n================ fallback code-check ================");
  console.log(`fallback words: ${wc(fallback.body)}`);
  console.log(`fallback checkEmail fails: ${JSON.stringify(checkEmail(fallback, base()))}`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
