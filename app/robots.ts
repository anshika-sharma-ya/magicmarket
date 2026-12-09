import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site.ts';

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/mcp', '/api/'] }, sitemap: `${SITE}/sitemap.xml` };
}
