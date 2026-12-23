/**
 * Where to go after logging in: the page the user wanted (`?next=`), but only if it is a path inside this app.
 * Anything else (another site, a protocol-relative `//host`, a backslash trick) falls back to the home page.
 */
export function safeNext(raw: string | null | undefined): string {
  if (!raw?.startsWith("/")) return "/";
  if (raw.startsWith("//") || raw.includes("\\") || raw.includes("://")) return "/";
  // Do not bounce between the public pages.
  if (/^\/(login|register|forgot-password)(\/|\?|$)/.test(raw)) return "/";
  return raw;
}
