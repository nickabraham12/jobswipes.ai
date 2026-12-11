/**
 * Render an email body (plain text, as the writer/user typed it) into clean,
 * email-client-safe HTML. Used for both the first outbound send and replies so
 * every message we send looks the same in Gmail/Outlook.
 *
 * Rules:
 * - Blank lines separate paragraphs (real <p> spacing, not a pile of <br>s).
 * - Single newlines inside a paragraph become <br> (e.g. a signature block).
 * - Inline styles only (email clients strip <style>/class), constrained width
 *   and a comfortable line-height so it reads like a hand-written note.
 */
export function emailBodyToHtml(body: string): string {
  const normalized = body.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((block) => escapeHtml(block).split("\n").join("<br>"))
    .filter((p) => p.length > 0);

  const inner = paragraphs
    .map((p, i) => {
      const last = i === paragraphs.length - 1;
      return `<p style="margin:0 0 ${last ? "0" : "16px"};padding:0;">${p}</p>`;
    })
    .join("");

  return (
    `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;` +
    `font-size:15px;line-height:1.6;color:#1a1a1a;max-width:560px;">` +
    inner +
    `</div>`
  );
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
