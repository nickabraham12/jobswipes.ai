/** Inputs to the AI message writer (one JSON object per card). */
export type WriterInput = {
  sender: {
    first_name: string;
    target_roles: string[];
    wins: string[];
    profile_highlights: string[];
    tone: string;
    linkedin_url: string | null;
    resume_attached: boolean;
  };
  sender_history: {
    past_employers: string[];
    schools: string[];
    industries: string[];
  };
  job: {
    title: string;
    company: string;
    location: string | null;
    posted_days_ago: number;
    summary: string[];
  };
  contact: {
    first_name: string;
    title: string;
    contact_rule: "hiring_team" | "team_leader" | "most_senior";
    past_employers: string[];
    school: string | null;
  };
  company: {
    employees: number | null;
    one_year_growth: number | null;
    funding: { round: string; date: string } | null;
    scoops: Array<{ type: string; date: string; line: string }>;
    news: Array<{ headline: string; date: string }>;
  };
  shared: {
    same_past_employer: string | null;
    same_school: string | null;
    same_industry: string | null;
  };
  recent: {
    angles: string[];
    subjects: string[];
    openings: string[];
  };
};

export type Angle = "funding" | "news" | "common_ground" | "proof" | "short";

export type WriterOutput = {
  angle: Angle;
  facts_used: string[];
  subject: string;
  body: string;
};
