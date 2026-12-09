import { getListing } from '@/lib/search.ts';
import { lightLabel } from '@/lib/health.ts';
import { card, OG_SIZE } from '../../../og.tsx';

export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = 'API listing on MagicMarket';

export default async function Image({ params }: { params: Promise<{ workspace: string; slug: string }> }) {
  const { workspace, slug } = await params;
  const l = await getListing(`${workspace}/${slug}`);
  if (!l) return card({ kicker: 'API.market listing', title: 'Not listed', lines: [] });
  return card({
    kicker: `by ${l.workspace}`,
    title: l.title.length > 90 ? `${l.title.slice(0, 87)}...` : l.title,
    lines: [l.price, `${l.total_calls.toLocaleString('en-US')} calls so far`],
    light: { color: l.light, label: lightLabel(l.light, l.activity_only) },
  });
}
