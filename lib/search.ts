import { sql } from './db.ts';
import { noEmoji } from './cost.ts';

export type Filters = { freeOnly?: boolean; maxPerCallUsd?: number; category?: string; limit?: number };
export type Light = 'green' | 'amber' | 'red' | 'unknown';
export type Hit = {
  id: string; title: string; workspace: string; description: string; categories: string[];
  rating: number | null; review_count: number; total_calls: number;
  light: Light; activity_only: boolean; price: string; free_calls: number; url: string; score: number;
};
type PlanRow = { monthly_usd: number | string; included_calls: number | string; per_call_usd: number | string | null };

export const listingUrl = (id: string) => `https://api.market/store/${id}`;

// One line a person or an agent can compare: free calls, then cheapest per-call or monthly price.
export function priceSummary(plans: PlanRow[]): string {
  const free = plans.filter((p) => Number(p.monthly_usd) === 0 && Number(p.included_calls) > 0);
  const perCall = plans.filter((p) => Number(p.monthly_usd) === 0 && p.per_call_usd != null).map((p) => Number(p.per_call_usd));
  const monthly = plans.filter((p) => Number(p.monthly_usd) > 0).map((p) => Number(p.monthly_usd));
  const parts: string[] = [];
  if (free.length) parts.push(`${Math.max(...free.map((p) => Number(p.included_calls))).toLocaleString('en-US')} free calls`);
  if (perCall.length) parts.push(`$${Math.min(...perCall)} per call`);
  if (monthly.length) parts.push(`from $${Math.min(...monthly)}/month`);
  return parts.join(' · ') || 'see listing';
}

// Query embedding, cached so repeat queries skip the model.
export async function queryVector(query: string): Promise<string> {
  const key = query.trim().toLowerCase().replace(/\s+/g, ' ');
  const [hit] = await sql<{ v: string }[]>`select embedding::text as v from query_cache where q = ${key}`;
  if (hit) return hit.v;
  // Loaded lazily: if the model runtime can't load, only the vector half of search is lost, not the page.
  const { embed, toVector } = await import('./embed.ts');
  const v = toVector((await embed([key]))[0]);
  await sql`insert into query_cache (q, embedding) values (${key}, ${v}::vector) on conflict (q) do nothing`;
  return v;
}

// Hybrid search: full-text and vector candidates (top 50 each) merged by reciprocal rank fusion,
// then nudged by usage, rating and health. Falls back to full-text alone if embedding fails.
export async function search(q: string, f: Filters = {}): Promise<Hit[]> {
  const query = q.trim();
  if (!query) return [];
  let vec: string | null = null;
  try {
    vec = await queryVector(query);
  } catch (e) {
    console.warn(`search: embedding unavailable, using full-text only: ${(e as Error).message}`);
  }
  const limit = Math.min(Math.max(f.limit ?? 10, 1), 50);
  const freeOnly = !!f.freeOnly;
  const maxPrice = f.maxPerCallUsd ?? null;
  const category = f.category || null;

  const rows = await sql<(Omit<Hit, 'price' | 'url' | 'free_calls'> & { plans: PlanRow[] })[]>`
    with cand as (
      select l.* from listings l
      where (${category}::text is null or ${category} = any(l.categories))
        and (not ${freeOnly} or exists (select 1 from plans p where p.listing_id = l.id and p.monthly_usd = 0 and p.included_calls > 0))
        and (${maxPrice}::numeric is null or exists (select 1 from plans p where p.listing_id = l.id and p.per_call_usd <= ${maxPrice}))
    ),
    fts as (
      select id, row_number() over (order by ts_rank_cd(search_tsv, wq) desc) as r
      -- any word may match (OR), ranking rewards matching more of them; plain AND misses natural-language queries
      from cand, (select regexp_replace(websearch_to_tsquery('english', ${query})::text, ' & (?!!)', ' | ', 'g')::tsquery as wq) w
      where search_tsv @@ wq
      order by r limit 50
    ),
    vec as (
      select id, row_number() over (order by embedding <=> ${vec}::vector) as r
      from cand
      where ${vec}::vector is not null and embedding is not null
      order by embedding <=> ${vec}::vector limit 50
    ),
    fused as (
      -- k = 10 (not the usual 60) keeps the gap between ranks larger than the small boosts below
      select id, sum(1.0 / (10 + r)) as rrf from (select * from fts union all select * from vec) u group by id
    )
    select l.id, l.title, l.workspace, left(l.description, 300) as description, l.categories,
           l.rating, l.review_count, l.total_calls,
           coalesce(h.light, 'unknown') as light, coalesce(h.activity_only, true) as activity_only,
           (f.rrf
             * (1 + 0.005 * ln(1 + l.total_calls))
             * (1 + 0.01 * coalesce(l.rating, 0) * least(l.review_count, 10) / 10.0)
             * case h.light when 'red' then 0.5 when 'amber' then 0.85 else 1 end)::float8 as score,
           coalesce((select json_agg(json_build_object('monthly_usd', p.monthly_usd, 'included_calls', p.included_calls,
                                                       'per_call_usd', p.per_call_usd))
                     from plans p where p.listing_id = l.id), '[]') as plans
    from fused f
    join listings l on l.id = f.id
    left join listing_health h on h.listing_id = l.id
    order by score desc
    limit ${limit}`;

  return rows.map(toHit);
}

function toHit({ plans, ...r }: Omit<Hit, 'price' | 'url' | 'free_calls'> & { plans: PlanRow[] }): Hit {
  return {
    ...r,
    title: noEmoji(r.title),
    total_calls: Number(r.total_calls),
    price: priceSummary(plans),
    free_calls: Math.max(0, ...plans.filter((p) => Number(p.monthly_usd) === 0).map((p) => Number(p.included_calls))),
    url: listingUrl(r.id),
  };
}

// Most-used listings, optionally in some categories (the home page's popular row), or, with `like`, the
// listings whose embeddings sit closest to that listing's (similar APIs). Red listings are left out.
export async function related({ categories = [], exclude = '', like = '', limit = 4 }:
  { categories?: string[]; exclude?: string; like?: string; limit?: number }): Promise<Hit[]> {
  const rows = await sql<(Omit<Hit, 'price' | 'url' | 'free_calls'> & { plans: PlanRow[] })[]>`
    select l.id, l.title, l.workspace, left(l.description, 300) as description, l.categories,
           l.rating, l.review_count, l.total_calls,
           coalesce(h.light, 'unknown') as light, coalesce(h.activity_only, true) as activity_only, 0::float8 as score,
           coalesce((select json_agg(json_build_object('monthly_usd', p.monthly_usd, 'included_calls', p.included_calls,
                                                       'per_call_usd', p.per_call_usd))
                     from plans p where p.listing_id = l.id), '[]') as plans
    from listings l left join listing_health h on h.listing_id = l.id
    where l.id <> ${exclude}
      and (cardinality(${categories}::text[]) = 0 or l.categories && ${categories}::text[])
      and coalesce(h.light, 'unknown') <> 'red'
    -- no \`like\`, or it has no embedding yet: the distance is null for every row and usage decides
    order by l.embedding <=> (select embedding from listings where id = ${like}) nulls last, l.total_calls desc
    limit ${limit}`;
  return rows.map(toHit);
}

// niche_rank = where a listing stands by calls among itself and its 10 nearest listings by meaning
// (1 = most used); null without an embedding. Stored after each embed run: per request it took 13 s for big sellers.
export async function refreshNicheRanks(): Promise<void> {
  await sql`
    update listings l set niche_rank = case when l.embedding is not null then (
      select 1 + count(*)::int from (
        select o.total_calls from listings o
        where o.id <> l.id and o.embedding is not null
        order by o.embedding <=> l.embedding limit 10) n
      where n.total_calls > l.total_calls) end`;
}

// All of one seller's listings, most used first.
export async function sellerListings(workspace: string): Promise<(Hit & { niche_rank: number | null })[]> {
  const rows = await sql<(Omit<Hit, 'price' | 'url' | 'free_calls'> & { plans: PlanRow[]; niche_rank: number | null })[]>`
    select l.id, l.title, l.workspace, left(l.description, 300) as description, l.categories,
           l.rating, l.review_count, l.total_calls,
           coalesce(h.light, 'unknown') as light, coalesce(h.activity_only, true) as activity_only, 0::float8 as score,
           coalesce((select json_agg(json_build_object('monthly_usd', p.monthly_usd, 'included_calls', p.included_calls,
                                                       'per_call_usd', p.per_call_usd))
                     from plans p where p.listing_id = l.id), '[]') as plans,
           l.niche_rank
    from listings l left join listing_health h on h.listing_id = l.id
    where l.workspace = ${workspace}
    order by l.total_calls desc, l.id`;
  return rows.map(({ niche_rank, ...r }) => ({ ...toHit(r), niche_rank }));
}

// Adds one to today's counter for a source. Never fails the request it counts.
export async function track(source: string): Promise<void> {
  await sql`insert into usage_daily (source, hits) values (${source}, 1)
            on conflict (day, source) do update set hits = usage_daily.hits + 1`.catch(() => {});
}

// Categories for the filter menu, most used first.
export async function topCategories(limit = 40): Promise<string[]> {
  const rows = await sql<{ c: string }[]>`
    select c from listings, unnest(categories) c group by c order by count(*) desc, c limit ${limit}`;
  return rows.map((r) => r.c);
}

export async function getListing(id: string) {
  const [l] = await sql`
    select l.id, l.title, l.workspace, l.description, l.categories, l.tags, l.rating, l.review_count,
           l.total_calls, l.subscribers, l.crawled_at, l.seller_updated_at,
           coalesce(h.light, 'unknown') as light, coalesce(h.activity_only, true) as activity_only,
           h.last_growth, h.probe_runs, h.success_rate, h.median_ms, h.status_up_24h
    from listings l left join listing_health h on h.listing_id = l.id
    where l.id = ${id}`;
  if (!l) return null;
  const plans = await sql<(PlanRow & { name: string })[]>`
    select name, monthly_usd, included_calls, per_call_usd from plans where listing_id = ${id} order by monthly_usd, name`;
  const endpoints = await sql<{ method: string; path: string }[]>`
    select method, path from endpoints where listing_id = ${id} order by path, method`;
  return {
    id: l.id as string, title: noEmoji(l.title as string), workspace: l.workspace as string, description: l.description as string,
    categories: l.categories as string[], tags: l.tags as string[], rating: l.rating as number | null,
    review_count: l.review_count as number, total_calls: Number(l.total_calls), subscribers: l.subscribers as number,
    crawled_at: l.crawled_at as Date, seller_updated_at: l.seller_updated_at as Date | null, light: l.light as Light, activity_only: l.activity_only as boolean,
    last_growth: l.last_growth as Date | null, probe_runs: l.probe_runs as number | null,
    success_rate: l.success_rate as number | null, median_ms: l.median_ms as number | null,
    status_up_24h: l.status_up_24h == null ? null : Number(l.status_up_24h),
    plans: [...plans], endpoints: [...endpoints], price: priceSummary([...plans]), url: listingUrl(id),
  };
}
