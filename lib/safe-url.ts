/**
 * Only allow http(s) URLs to reach an <a href>. Third-party data (Apify job
 * URLs, ZoomInfo LinkedIn URLs) could otherwise carry a `javascript:` URI that
 * executes in our origin when clicked. Returns undefined for anything unsafe,
 * so callers can conditionally render the link.
 */
export function safeExternalUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  try {
    const u = new URL(url.trim());
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : undefined;
  } catch {
    return undefined;
  }
}
