/**
 * leadgen.io brand tokens, mirrored from app/globals.css so server code
 * (e.g. the transactional email templates) can reach the same palette.
 */
export const brand = {
  ink: "#1F1630",
  body: "#4A4058",
  paper: "#FBF8F3",
  paper2: "#F5F0E8",
  purple: "#491D77",
  purpleDeep: "#2E0F4F",
  orchid: "#BA62B9",
  lavender: "#EFE7F8",
  lavLine: "#DCCDEE",
  line: "#E6DFEC",
  mint: "#C2F4DB",
  mintInk: "#0F6B47",
  butter: "#F7EAD5",
  butterInk: "#8A5A12",
} as const;

/**
 * The fixed status vocabulary used everywhere in the product. Each maps to a
 * pill style. No open counts anywhere (scope rule).
 */
export const STATUS_PILL: Record<
  string,
  { label: string; bg: string; fg: string }
> = {
  sent: { label: "Sent", bg: brand.lavender, fg: brand.purple },
  replied: { label: "Replied", bg: brand.lavender, fg: brand.purple },
  interested: { label: "Interested", bg: brand.mint, fg: brand.mintInk },
  not_interested: { label: "Not interested", bg: brand.line, fg: brand.body },
  out_of_office: { label: "Out of office", bg: brand.butter, fg: brand.butterInk },
  bounced: { label: "Bounced", bg: brand.butter, fg: brand.butterInk },
};
