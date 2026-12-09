import { notFound } from 'next/navigation';
import { sellerListings } from '@/lib/search.ts';
import { SITE } from '@/lib/site.ts';
import { LightTag } from '../../ui.tsx';

export const dynamic = 'force-dynamic';

const n = (v: number) => v.toLocaleString('en-US');

// A seller's dashboard: every listing with its light, its rank among similar APIs, and its badge.
export default async function SellerPage({ params }: { params: Promise<{ workspace: string }> }) {
  const { workspace } = await params;
  const listings = await sellerListings(workspace);
  if (!listings.length) notFound();
  const lit = listings.filter((l) => l.light !== 'unknown').length;
  const top = listings.filter((l) => l.niche_rank === 1).length;

  return (
    <>
      <a href="/sellers" className="back" aria-label="Back to sellers">←</a>
      <section className="seller-head">
        <h1>{workspace}</h1>
        <p className="tagline">
          {n(listings.length)} APIs on API.market · {n(listings.reduce((s, l) => s + l.total_calls, 0))} calls in total ·{' '}
          {top} most used among their similar APIs · {lit} with a health light so far
        </p>
      </section>
      <div className="panel compare">
        <table>
          <thead>
            <tr><th scope="col">API</th><th scope="col">Health</th><th scope="col">Calls</th><th scope="col">Rank among 10 similar</th><th scope="col">Price</th><th scope="col">Badge for your README</th></tr>
          </thead>
          <tbody>
            {listings.map((l) => (
              <tr key={l.id}>
                <td><a href={`/store/${l.id}`}>{l.title}</a></td>
                <td><LightTag light={l.light} activityOnly={l.activity_only} /></td>
                <td>{n(l.total_calls)}</td>
                <td>{l.niche_rank == null ? '-' : <a href={`/store/${l.id}`}>{`#${l.niche_rank} of 11`}</a>}</td>
                <td>{l.price}</td>
                <td><code className="snippet">{`![health](${SITE}/badge/${l.id})`}</code></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="quiet">The rank compares calls with the 10 listings closest in meaning. Open an API to see those competitors side by side.</p>
    </>
  );
}
