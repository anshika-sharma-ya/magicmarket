import { notFound } from 'next/navigation';
import { getListing, related } from '@/lib/search.ts';
import { lightLabel } from '@/lib/health.ts';
import { SITE } from '@/lib/site.ts';
import { Cover, CardRow, LightTag, Stars } from '../../../ui.tsx';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ workspace: string; slug: string }> }) {
  const { workspace, slug } = await params;
  const l = await getListing(`${workspace}/${slug}`);
  return l ? { title: `${l.title} · MagicMarket`, description: `${l.price}. ${l.description.slice(0, 150)}` } : {};
}

const day = (d: Date | string | null) => (d ? new Date(d).toISOString().slice(0, 10) : 'not seen yet');

export default async function ListingPage({ params }: { params: Promise<{ workspace: string; slug: string }> }) {
  const { workspace, slug } = await params;
  const l = await getListing(`${workspace}/${slug}`);
  if (!l) notFound();
  const similar = await related({ like: l.id, exclude: l.id, limit: 4 });
  const badge = `/badge/${l.id}`;

  return (
    <>
      <a href="/" className="back" aria-label="Back to search">←</a>
      <section className="product">
        <Cover id={l.id} title={l.title} category={l.categories[0]} big />
        <div>
          <div className="product-head">
            <div>
              <h1>{l.title}</h1>
              <Stars rating={l.rating} count={l.review_count} />
            </div>
            <span className="price-box">{l.price}</span>
          </div>
          <dl className="specs">
            <dt>Seller</dt><dd><a href={`/seller/${l.workspace}`}>{l.workspace}</a></dd>
            <dt>Health</dt><dd><LightTag light={l.light} activityOnly={l.activity_only} /></dd>
            <dt>Calls</dt><dd>{l.total_calls.toLocaleString('en-US')}</dd>
            <dt>Subscribers</dt><dd>{l.subscribers.toLocaleString('en-US')}</dd>
            <dt>Categories</dt><dd>{l.categories.length ? l.categories.map((c, i) => (
              <span key={c}>{i > 0 && ', '}<a href={`/?category=${encodeURIComponent(c)}`}>{c.replace(/-/g, ' ')}</a></span>
            )) : '-'}</dd>
            <dt>Endpoints</dt><dd>{l.endpoints.length}</dd>
          </dl>
          <h2 className="section-title">Description</h2>
          <div className="desc">{l.description}</div>
          <div className="actions">
            <a className="btn" href={l.url}>Open on API.market</a>
            {similar.length > 0 && (
              <a className="btn ghost" href={`/compare?ids=${[l.id, ...similar.slice(0, 3).map((h) => h.id)].join(',')}`}>Compare with similar</a>
            )}
            <img src={badge} alt={`Health: ${lightLabel(l.light, l.activity_only)}`} />
          </div>
        </div>
      </section>

      <div className="two">
        <section>
          <h2 className="section-title">Health</h2>
          <div className="panel">
            <dl className="specs">
              <dt>Light</dt><dd><LightTag light={l.light} activityOnly={l.activity_only} /></dd>
              <dt>Last growth in calls</dt><dd>{day(l.last_growth)}</dd>
              <dt>Probes, 7 days</dt>
              <dd>{l.probe_runs ? `${l.probe_runs} runs, ${(Number(l.success_rate) * 100).toFixed(1)}% ok, median ${Math.round(Number(l.median_ms))} ms` : 'not probed'}</dd>
              <dt>API.market uptime, 24h</dt>
              <dd>{l.status_up_24h == null ? 'not monitored' : `${(l.status_up_24h * 100).toFixed(1)}%`}</dd>
              <dt>Last updated by seller</dt><dd>{day(l.seller_updated_at)}</dd>
              <dt>Last crawled</dt><dd>{day(l.crawled_at)}</dd>
            </dl>
            <p className="quiet" style={{ margin: 0 }}>Embed the badge: <code>{`![health](${SITE}${badge})`}</code></p>
          </div>
        </section>
        <section>
          <h2 className="section-title">Plans</h2>
          <div className="panel">
            <table>
              <thead><tr><th>Plan</th><th>Month</th><th>Included</th><th>Extra call</th></tr></thead>
              <tbody>
                {l.plans.map((p) => (
                  <tr key={p.name}>
                    <td>{p.name}</td><td>${Number(p.monthly_usd)}</td>
                    <td>{Number(p.included_calls).toLocaleString('en-US')}</td>
                    <td>{p.per_call_usd == null ? 'hard limit' : `$${Number(p.per_call_usd)}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <h2 className="section-title">Endpoints ({l.endpoints.length})</h2>
      <div className="panel">
        <table>
          <tbody>
            {l.endpoints.map((e) => <tr key={`${e.method} ${e.path}`}><td style={{ width: 70 }}><code>{e.method}</code></td><td><code>{e.path}</code></td></tr>)}
          </tbody>
        </table>
      </div>

      <CardRow title="Similar APIs" hits={similar} />
    </>
  );
}
