import { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { baseSEO } from '@/lib/config/seo';
import { isIndexableHost } from '@/lib/seo/indexable-host';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const baseUrl = baseSEO.siteUrl;

  // Pre-prod, the server IP and Temps preview names serve the same app: keep crawlers out of them.
  if (!isIndexableHost(await headers(), baseUrl)) {
    return { rules: { userAgent: '*', disallow: '/' } };
  }

  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/_next/static/',
          '/_next/image/',
          '/treatments',
          '/treatments/panchakarma',
          '/treatments/agnikarma',
          '/treatments/viddha-karma',
          '/team',
          '/about',
          '/contact',
          '/auth/login',
        ],
        disallow: [
          '/dashboard/',
          '/api/',
          '/admin/',
          '/private/',
          '*.json',
          '/temp/',
        ],
      },
      {
        userAgent: 'Googlebot',
        allow: [
          '/',
          '/*',
          '/auth/*',
        ],
        disallow: [
          '/dashboard/',
          '/api/',
          '/admin/',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
