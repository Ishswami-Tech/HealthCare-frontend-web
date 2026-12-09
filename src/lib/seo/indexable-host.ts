/**
 * Search engines should index the site only at its canonical address (the host of
 * `baseSEO.siteUrl`, https://www.viddhakarma.com). The same app also answers on pre-prod, the
 * server IP and the Temps preview names; those addresses must stay out of search results.
 *
 * Kept free of `@/` imports so `node --test` can load it directly.
 */

/** Value of the `X-Robots-Tag` header sent on every address except the canonical one. */
export const NOINDEX_ROBOTS_HEADER = "noindex, nofollow";

interface HeaderSource {
  get(name: string): string | null;
}

/** "Www.Example.com:443" -> "www.example.com"; "[::1]:3000" -> "[::1]"; "" for a missing value. */
export function normalizeHostname(value: string | null | undefined): string {
  const host = (value ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  if (host.startsWith("[")) {
    const end = host.indexOf("]");
    return end === -1 ? host : host.slice(0, end + 1);
  }
  return host.split(":")[0] ?? "";
}

/**
 * Whether this request reached the canonical address. Either `Host` or `X-Forwarded-Host` naming
 * the canonical host is enough: whichever one the reverse proxy preserves, a request to www is
 * always indexable, and a forged header can only make another address look like www (to the
 * sender alone), never hide www from search engines.
 */
export function isIndexableHost(headers: HeaderSource, siteUrl: string): boolean {
  let canonical: string;
  try {
    canonical = new URL(siteUrl).hostname.toLowerCase();
  } catch {
    return false;
  }
  return (
    normalizeHostname(headers.get("host")) === canonical ||
    normalizeHostname(headers.get("x-forwarded-host")) === canonical
  );
}
