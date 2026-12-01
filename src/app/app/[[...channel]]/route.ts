import { appLinkTarget } from "@/lib/app-link/app-link";

/**
 * Short link to the Android app: /app, /app/qr, /app/whatsapp, /app/web (see lib/app-link).
 * A temporary redirect so the target can change later without phones caching the old one.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ channel?: string[] }> },
) {
  const { channel } = await params;
  return new Response(null, {
    status: 302,
    headers: {
      Location: appLinkTarget(channel),
      "Cache-Control": "no-store",
    },
  });
}
