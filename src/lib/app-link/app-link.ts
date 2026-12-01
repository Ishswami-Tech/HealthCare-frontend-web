/**
 * Short link to the clinic's Android app: viddhakarma.com/app (optionally /app/qr, /app/whatsapp,
 * /app/web). It sends Android phones and computers to the Google Play listing, tagged with the
 * channel so Play Console (Statistics > Acquisition) shows which link brought each install, and
 * iPhones (no iOS app) to the clinic website.
 */

/** The app's Google Play package name (fixed for the life of the listing). */
export const ANDROID_APP_ID = "ishswami.in.drchandrakumardeshmukh";

/** Channels with their own link; anything else counts as the plain /app link. */
export const APP_LINK_CHANNELS = ["qr", "whatsapp", "web"] as const;
export type AppLinkChannel = (typeof APP_LINK_CHANNELS)[number] | "link";

/** Where iPhones go: the clinic's public home page (there is no iOS app). */
export const APPLE_FALLBACK_PATH = "/";

export function appLinkChannel(segments: readonly string[] | undefined): AppLinkChannel {
  const first = (segments?.[0] ?? "").trim().toLowerCase();
  return (APP_LINK_CHANNELS as readonly string[]).includes(first) ? (first as AppLinkChannel) : "link";
}

/** Play listing URL with an install referrer naming the channel. */
export function playStoreUrl(channel: AppLinkChannel): string {
  const url = new URL("https://play.google.com/store/apps/details");
  url.searchParams.set("id", ANDROID_APP_ID);
  url.searchParams.set(
    "referrer",
    `utm_source=${channel}&utm_medium=shortlink&utm_campaign=app_link`,
  );
  return url.toString();
}

/** iPhone, iPad or iPod (iPadOS that reports a desktop Mac browser goes to Play's web page). */
export function isAppleMobile(userAgent: string | null | undefined): boolean {
  return /\b(iPhone|iPad|iPod)\b/i.test(userAgent ?? "");
}

/** Where the short link sends this visitor: an absolute Play URL or a path on this site. */
export function appLinkTarget(
  segments: readonly string[] | undefined,
  userAgent: string | null | undefined,
): string {
  if (isAppleMobile(userAgent)) return APPLE_FALLBACK_PATH;
  return playStoreUrl(appLinkChannel(segments));
}
