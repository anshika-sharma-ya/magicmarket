import { createHash } from 'node:crypto';

export type Listing = {
  id: string; workspace: string; slug: string; title: string; description: string;
  categories: string[]; tags: string[]; rating: number | null; review_count: number;
  total_calls: number; subscribers: number; text_hash: string; api_prefix: string | null; seller_updated_at: string | null;
};
export type Plan = { name: string; monthly_usd: number; included_calls: number; per_call_usd: number | null };
export type Endpoint = { method: string; path: string };
export type Parsed = { listing: Listing; plans: Plan[]; endpoints: Endpoint[] };

const num = (v: unknown) => (v === null || v === undefined || v === '' ? 0 : Number(v));

// The text we embed and hash; title and tags first so they dominate.
export function embedText(l: Pick<Listing, 'title' | 'tags' | 'categories' | 'description'>): string {
  return [l.title, l.tags.join(', '), l.categories.join(', '), l.description].join('\n').slice(0, 2000);
}

// Turns one api.market product page into rows. Returns null for pages that are not a live public product.
// Revenue is present in the page data and deliberately ignored.
export function parseProductPage(html: string): Parsed | null {
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return null;
  const pp = JSON.parse(m[1])?.props?.pageProps;
  const p = pp?.publicProduct;
  if (!p || p.deletedAt || !p.workspace?.slug || !p.slug) return null;

  const configs = (p.pricingPlans ?? [])
    .map((pl: any) => pl.currentProductConfig)
    .filter((c: any) => c && c.access === 'public');

  const plans: Plan[] = configs.map((c: any) => {
    const cfg = c.pricingPlanConfig ?? {};
    return {
      name: String(c.name ?? 'Plan'),
      monthly_usd: num(cfg.subscriptionPricePerMonth),
      included_calls: num(cfg.apiCallLimit),
      per_call_usd: cfg.aPILimitType === 'SOFT' ? num(cfg.apiSoftLimitOverHead) : null,
    };
  });

  const seen = new Set<string>();
  const endpoints: Endpoint[] = [];
  for (const c of configs) for (const e of c.endpoints ?? []) {
    const method = String(e.requestType ?? 'get').toUpperCase();
    const k = `${method} ${e.path}`;
    if (e.path && !seen.has(k)) { seen.add(k); endpoints.push({ method, path: String(e.path) }); }
  }

  const reviews: any[] = pp.reviews ?? [];
  const partial = {
    title: String(p.title ?? p.name ?? p.slug),
    description: String(p.description ?? p.subtitle ?? ''),
    categories: (p.categories ?? []).map(String),
    tags: (p.metaTags ?? []).map(String),
  };
  const listing: Listing = {
    id: `${p.workspace.slug}/${p.slug}`,
    workspace: p.workspace.slug,
    slug: p.slug,
    ...partial,
    rating: pp.averageRating == null ? null : Number(pp.averageRating),
    review_count: reviews.length,
    total_calls: num(p.analytics?.[0]?.totalApiCalls),
    subscribers: num(p.analytics?.[0]?.totalSubscribers),
    seller_updated_at: p.updatedAt ? String(p.updatedAt) : null,
    api_prefix: configs.find((c: any) => c.apiPrefix)?.apiPrefix ?? null,
    text_hash: createHash('sha1').update(embedText(partial)).digest('hex'),
  };
  return { listing, plans, endpoints };
}

export function productUrls(sitemapXml: string): string[] {
  return [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => m[1].trim())
    .filter((u) => /^https:\/\/api\.market\/store\/[^/]+\/[^/]+$/.test(u));
}
