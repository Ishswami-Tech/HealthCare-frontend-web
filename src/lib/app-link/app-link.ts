/**
 * Short link to the clinic's Android app: viddhakarma.com/app (optionally /app/qr, /app/whatsapp,
 * /app/web). It sends Android phones and computers to the Google Play listing, tagged with the
 * channel so Play Console (Statistics > Acquisition) shows which link brought each install.
 * Every device goes there, iPhones included (Play's web page shows the listing and can send the
 * install to the patient's Android phone).
 */

/** The app's Google Play package name (fixed for the life of the listing). */
export const ANDROID_APP_ID = "ishswami.in.drchandrakumardeshmukh";

/** Channels with their own link; anything else counts as the plain /app link. */
export const APP_LINK_CHANNELS = ["qr", "whatsapp", "web"] as const;
export type AppLinkChannel = (typeof APP_LINK_CHANNELS)[number] | "link";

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

/** Where the short link sends every visitor: the Play listing, tagged with the channel. */
export function appLinkTarget(segments: readonly string[] | undefined): string {
  return playStoreUrl(appLinkChannel(segments));
}
