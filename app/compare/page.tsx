import { getListing } from '@/lib/search.ts';
import { CompareTable, type Item } from './table.tsx';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Compare APIs · MagicMarket' };

const ID = /^[\w.-]+\/[\w.-]+$/;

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

  const items: Item[] = listings.map((l) => ({
    id: l.id, title: l.title, workspace: l.workspace, light: l.light, activity_only: l.activity_only,
    status_up_24h: l.status_up_24h, price: l.price, total_calls: l.total_calls, subscribers: l.subscribers,
    rating: l.rating, review_count: l.review_count, endpoints: l.endpoints.length, plans: l.plans, url: l.url,
    seller_updated_at: l.seller_updated_at ? new Date(l.seller_updated_at).toISOString() : null,
  }));

  return (
    <>
      <a href={`/store/${listings[0].id}`} className="back" aria-label="Back">←</a>
      <h1 className="section-title">Compare APIs</h1>
      <CompareTable items={items} />
    </>
  );
}
