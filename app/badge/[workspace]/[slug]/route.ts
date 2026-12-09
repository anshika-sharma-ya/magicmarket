import { sql } from '@/lib/db.ts';
import { LIGHT_COLOR, lightLabel } from '@/lib/health.ts';
import type { Light } from '@/lib/search.ts';

export const dynamic = 'force-dynamic';

// GET /badge/<workspace>/<slug>: a small SVG health badge sellers can embed.
export async function GET(_req: Request, { params }: { params: Promise<{ workspace: string; slug: string }> }) {
  const { workspace, slug } = await params;
  const [row] = await sql<{ light: Light; activity_only: boolean }[]>`select light, activity_only from listing_health where listing_id = ${`${workspace}/${slug}`}`;
  const light: Light = row?.light ?? 'unknown';
  const label = row ? lightLabel(light, row.activity_only) : 'not listed';
  const left = 'MagicMarket health';
  const lw = 128, rw = Math.round(label.length * 6.6 + 16); // shortcut: width estimated from character count
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${lw + rw}" height="20" role="img" aria-label="${left}: ${label}">
<rect width="${lw}" height="20" fill="#3f3f46"/><rect x="${lw}" width="${rw}" height="20" fill="${LIGHT_COLOR[light]}"/>
<g fill="#fff" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11">
<text x="8" y="14">${left}</text><text x="${lw + 8}" y="14">${label}</text></g></svg>`;
  return new Response(svg, { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=3600' } });
}
