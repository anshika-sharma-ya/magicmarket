import { search, track } from '@/lib/search.ts';
import { parseFilters } from '@/lib/filters.ts';

export const dynamic = 'force-dynamic';

// GET /api/search?q=...&free=1&max=0.01&category=...&limit=10
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const q = p.get('q')?.trim() ?? '';
  if (!q) return Response.json({ error: 'q is required' }, { status: 400 });
  if (q.length > 300) return Response.json({ error: 'q is too long (300 characters max)' }, { status: 400 });
  try {
    const [results] = await Promise.all([search(q, parseFilters(Object.fromEntries(p))), track('api')]);
    return Response.json({ query: q, results });
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'search unavailable' }, { status: 503 });
  }
}
