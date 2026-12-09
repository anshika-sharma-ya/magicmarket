import type { MetadataRoute } from 'next';
import { sql } from '@/lib/db.ts';
import { SITE } from '@/lib/site.ts';

export const dynamic = 'force-dynamic';

// Every listing page, so search engines can send people straight to an API.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const rows = await sql<{ id: string; crawled_at: Date }[]>`select id, crawled_at from listings order by id`;
  return [{ url: SITE }, ...rows.map((r) => ({ url: `${SITE}/store/${r.id}`, lastModified: r.crawled_at }))];
}
