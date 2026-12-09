import { getListing } from '@/lib/search.ts';
import { LightTag, Stars } from '../ui.tsx';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Compare APIs · MagicMarket' };

const ID = /^[\w.-]+\/[\w.-]+$/;
const n = (v: number) => v.toLocaleString('en-US');

// /compare?ids=a/b,c/d: up to four listings side by side.
export default async function Compare({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const ids = [...new Set(((await searchParams).ids ?? '').split(',').map((s) => s.trim()).filter((s) => ID.test(s)))].slice(0, 4);
  const listings = (await Promise.all(ids.map(getListing))).filter((l) => l !== null);

  if (listings.length < 2) {
    return (
      <section className="hero">
        <h1>Compare APIs</h1>
        <p className="tagline">Open any API and press "Compare with similar" to see it beside its closest alternatives.</p>
        <p><a className="btn" href="/">Search APIs -&gt;</a></p>
      </section>
    );
  }

  const rows: [string, (l: (typeof listings)[number]) => React.ReactNode][] = [
    ['Seller', (l) => l.workspace],
    ['Health', (l) => <LightTag light={l.light} activityOnly={l.activity_only} />],
    ['API.market uptime, 24h', (l) => (l.status_up_24h == null ? 'not monitored' : `${(l.status_up_24h * 100).toFixed(1)}%`)],
    ['Price', (l) => l.price],
    ['Calls so far', (l) => n(l.total_calls)],
    ['Subscribers', (l) => n(l.subscribers)],
    ['Rating', (l) => <Stars rating={l.rating} count={l.review_count} />],
    ['Endpoints', (l) => l.endpoints.length],
    ['', (l) => <a className="btn ghost" href={l.url}>Open on API.market</a>],
  ];

  return (
    <>
      <a href={`/store/${listings[0].id}`} className="back" aria-label="Back">←</a>
      <h1 className="section-title">Compare APIs</h1>
      <div className="panel compare">
        <table>
          <thead>
            <tr><th />{listings.map((l) => <th key={l.id} scope="col"><a href={`/store/${l.id}`}>{l.title}</a></th>)}</tr>
          </thead>
          <tbody>
            {rows.map(([label, cell]) => (
              <tr key={label}><th scope="row">{label}</th>{listings.map((l) => <td key={l.id}>{cell(l)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
