/**
 * Job Swipe brand tokens, mirrored from app/globals.css so server code
 * (e.g. the transactional email templates) can reach the same palette.
 */
export const brand = {
  ink: "#1B1A1F",
  body: "#5B5862",
  paper: "#FFFFFF",
  paper2: "#F6F6F8",
  brand: "#C9264A", // flame red
  brandDeep: "#9E1838", // deep red
  accent: "#FF7A45", // orange, unread
  blush: "#FFE8EC",
  blushLine: "#F4C3CD",
  line: "#E6E6EB",
  mint: "#C2F4DB",
  mintInk: "#0F6B47",
  butter: "#F7EAD5",
  butterLine: "#E6CFA3",
  butterInk: "#7A4F10",
} as const;

/**
 * The fixed status vocabulary used everywhere in the product. Each maps to a
 * pill style. No open counts anywhere (scope rule).
 */
export const STATUS_PILL: Record<
  string,
  { label: string; bg: string; fg: string }
> = {
  sent: { label: "Sent", bg: brand.paper2, fg: brand.body },
  replied: { label: "Replied", bg: brand.blush, fg: brand.brand },
  interested: { label: "Interested", bg: brand.mint, fg: brand.mintInk },
  not_interested: { label: "Not interested", bg: brand.line, fg: brand.body },
  out_of_office: { label: "Out of office", bg: brand.butter, fg: brand.butterInk },
  bounced: { label: "Bounced", bg: brand.butter, fg: brand.butterInk },
};
