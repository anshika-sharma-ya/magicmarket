import { sql } from '@/lib/db.ts';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Stats · MagicMarket' };

const n = (v: number | string) => Number(v).toLocaleString('en-US');
const SOURCE: Record<string, string> = {
  web: 'Searches on the website', api: 'Searches through the JSON API',
  'mcp:find_api': 'Agent calls: find_api', 'mcp:get_api': 'Agent calls: get_api', 'mcp:similar_apis': 'Agent calls: similar_apis',
};

// Public usage and coverage numbers, for the pitch and for anyone curious. Counts only, nothing personal.
export default async function Stats() {
  const [usage, [cat], lights] = await Promise.all([
    sql<{ source: string; today: number; month: number; total: number }[]>`
      select source, sum(hits) filter (where day = current_date)::int as today,
             sum(hits) filter (where day > current_date - 30)::int as month, sum(hits)::int as total
      from usage_daily group by source order by total desc`,
    sql<{ listings: number; embedded: number; sellers: number; calls: string }[]>`
      select count(*)::int as listings, count(embedding)::int as embedded, count(distinct workspace)::int as sellers,
             sum(total_calls)::text as calls from listings`,
    sql<{ light: string; c: number }[]>`select light, count(*)::int as c from listing_health group by light order by c desc`,
  ]);
  return (
    <>
      <h1 className="section-title">Stats</h1>
      <div className="two">
        <section>
          <h2 className="section-title">Usage</h2>
          <div className="panel">
            <table>
              <thead><tr><th>Source</th><th>Today</th><th>30 days</th><th>All time</th></tr></thead>
              <tbody>
                {usage.length ? usage.map((u) => (
                  <tr key={u.source}><td>{SOURCE[u.source] ?? u.source}</td><td>{n(u.today ?? 0)}</td><td>{n(u.month ?? 0)}</td><td>{n(u.total)}</td></tr>
                )) : <tr><td colSpan={4} className="quiet">No searches counted yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <section>
          <h2 className="section-title">Catalogue</h2>
          <div className="panel">
            <dl className="specs">
              <dt>APIs indexed</dt><dd>{n(cat.listings)}</dd>
              <dt>With meaning search</dt><dd>{n(cat.embedded)}</dd>
              <dt>Sellers</dt><dd>{n(cat.sellers)}</dd>
              <dt>Calls across all APIs</dt><dd>{n(cat.calls ?? 0)}</dd>
              {lights.map((l) => [<dt key={`t${l.light}`}>Light: {l.light}</dt>, <dd key={`d${l.light}`}>{n(l.c)}</dd>])}
            </dl>
          </div>
        </section>
      </div>
      <p className="quiet">Only counts are kept: no search text, IP addresses or user data.</p>
    </>
  );
}
