import { appLinkTarget } from "@/lib/app-link/app-link";

/**
 * Short link to the Android app: /app, /app/qr, /app/whatsapp, /app/web (see lib/app-link).
 * A temporary redirect so the target can change later without phones caching the old one. The
 * Location is the Play URL or a path on this site (kept relative: behind the proxy the request
 * URL can carry the container's host).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ channel?: string[] }> },
) {
  const { channel } = await params;
  return new Response(null, {
    status: 302,
    headers: {
      Location: appLinkTarget(channel, request.headers.get("user-agent")),
      // The target depends on the device, so no shared cache may keep one answer for everyone.
      "Cache-Control": "no-store",
      Vary: "User-Agent",
    },
  });
}
