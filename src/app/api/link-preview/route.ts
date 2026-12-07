import { NextRequest, NextResponse } from "next/server";
import { createPromiseTtlCache } from "@/lib/utils/promise-ttl-cache";

export const runtime = "nodejs";

type PreviewResponse = {
  title?: string;
  description?: string;
  image?: string;
  url?: string;
  siteName?: string;
};

const FALLBACK_PREVIEWS: Record<
  string,
  {
    title?: string;
    description?: string;
    siteName?: string;
    image?: string;
  }
> = {
  "www.charabibhasma.com": {
    title: "Charabi Bhasma Soup | The Trimarm Ayurved",
    description: "This is best superfast ayurved weight loss management kit",
    siteName: "charabibhasma.com",
  },
  "charabibhasma.com": {
    title: "Charabi Bhasma Soup | The Trimarm Ayurved",
    description: "This is best superfast ayurved weight loss management kit",
    siteName: "charabibhasma.com",
  },
  "play.google.com": {
    siteName: "Google Play",
  },
  "apps.apple.com": {
    siteName: "App Store",
  },
  "maps.app.goo.gl": {
    siteName: "Google Maps",
    image: "/drdeshmukh.webp",
  },
  "www.youtube.com": {
    siteName: "YouTube",
  },
  "youtube.com": {
    siteName: "YouTube",
  },
  "m.youtube.com": {
    siteName: "YouTube",
  },
  "youtu.be": {
    siteName: "YouTube",
  },
  "instagram.com": {
    siteName: "Instagram",
  },
  "www.instagram.com": {
    siteName: "Instagram",
  },
  "wa.me": {
    siteName: "WhatsApp",
  },
};

const ALLOWED_HOSTS = new Set([
  "www.charabibhasma.com",
  "charabibhasma.com",
  "play.google.com",
  "apps.apple.com",
  "maps.app.goo.gl",
  "www.youtube.com",
  "youtube.com",
  "m.youtube.com",
  "youtu.be",
  "instagram.com",
  "www.instagram.com",
  "wa.me",
]);

const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125 Safari/537.36";
/** Each external call (page, thumbnail) gives up after this long. */
const UPSTREAM_TIMEOUT_MS = 5_000;

/**
 * A preview costs up to 3 sequential external calls (the page, a redirect such as youtu.be ->
 * youtube.com, then the thumbnail), and the doctor-profile page asks for the same few links on
 * every visit. Built previews are kept per server instance; a failed one is retried after 5 min.
 * A preview can carry a thumbnail of up to ~1 MB (data URI), so the entry count stays small: the
 * allowed hosts are a short fixed list.
 */
const previewCache = createPromiseTtlCache<PreviewResponse>({
  ttlMs: 6 * 60 * 60 * 1000,
  failureTtlMs: 5 * 60 * 1000,
  maxEntries: 32,
});

class PreviewFetchError extends Error {
  constructor(status: number) {
    super(`Preview fetch failed with status ${status}`);
    this.name = "PreviewFetchError";
  }
}

function getMetaContent(html: string, candidates: string[]) {
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  const candidateSet = new Set(candidates);

  for (const tag of metaTags) {
    const content = tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i)?.[1]?.trim();
    if (!content) {
      continue;
    }

    const property = tag.match(/\bproperty\s*=\s*["']([^"']+)["']/i)?.[1]?.trim().toLowerCase();
    const name = tag.match(/\bname\s*=\s*["']([^"']+)["']/i)?.[1]?.trim().toLowerCase();

    if ((property && candidateSet.has(property)) || (name && candidateSet.has(name))) {
      return content;
    }
  }

  return undefined;
}

function stripHtml(value?: string) {
  return value?.replace(/\s+/g, " ").trim();
}

async function imageToDataUri(imageUrl: string) {
  try {
    const response = await fetch(imageUrl, {
      headers: {
        "user-agent": BROWSER_USER_AGENT,
        accept: "image/*,*/*;q=0.8",
      },
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!response.ok) {
      return undefined;
    }

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.startsWith("image/")) {
      return undefined;
    }

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > 1024 * 1024) {
      return undefined;
    }

    const base64 = Buffer.from(arrayBuffer).toString("base64");
    return `data:${contentType};base64,${base64}`;
  } catch {
    return undefined;
  }
}

/** Fetches the page and builds its preview (title, description, thumbnail as a data URI when small). */
async function buildPreview(parsedUrl: URL, host: string): Promise<PreviewResponse> {
  const response = await fetch(parsedUrl.toString(), {
    headers: {
      "user-agent": BROWSER_USER_AGENT,
      accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new PreviewFetchError(response.status);
  }

  const html = await response.text();
  const finalUrl = response.url || parsedUrl.toString();
  const fallbackPreview = FALLBACK_PREVIEWS[host] || {};

  const title =
    stripHtml(getMetaContent(html, ["og:title", "twitter:title"])) ||
    stripHtml(html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]) ||
    fallbackPreview.title ||
    parsedUrl.hostname;

  const description =
    stripHtml(getMetaContent(html, ["og:description", "description", "twitter:description"])) ||
    fallbackPreview.description;

  const imageSrc =
    getMetaContent(html, [
      "og:image:secure_url",
      "og:image:url",
      "og:image",
      "twitter:image",
      "twitter:image:src",
    ]) || undefined;

  let image: string | undefined;
  if (imageSrc) {
    const resolved = new URL(imageSrc, finalUrl).toString();
    image = (await imageToDataUri(resolved)) || resolved;
  }

  const payload: PreviewResponse = {
    title,
    url: finalUrl,
    siteName:
      stripHtml(getMetaContent(html, ["og:site_name", "application-name", "twitter:site"])) ||
      fallbackPreview.siteName ||
      parsedUrl.hostname,
  };

  if (description) {
    payload.description = description;
  }

  if (image) {
    payload.image = image;
  } else if (fallbackPreview.image) {
    payload.image = fallbackPreview.image;
  }

  return payload;
}

export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url");

  if (!url) {
    return NextResponse.json({ error: "Missing url" }, { status: 400 });
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    return NextResponse.json({ error: "Invalid protocol" }, { status: 400 });
  }

  const host = parsedUrl.hostname.toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) {
    return NextResponse.json({ error: "Host not allowed" }, { status: 403 });
  }

  try {
    const payload = await previewCache(parsedUrl.toString(), () => buildPreview(parsedUrl, host));
    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    return NextResponse.json({ error: "Preview failed" }, { status: 502 });
  }
}
