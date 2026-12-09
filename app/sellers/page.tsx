import { redirect } from 'next/navigation';

export const metadata = { title: 'For sellers · MagicMarket' };

// Sellers type their API.market workspace name and land on their dashboard.
export default async function Sellers({ searchParams }: { searchParams: Promise<{ ws?: string }> }) {
  const ws = ((await searchParams).ws ?? '').trim().toLowerCase();
  if (/^[\w.-]+$/.test(ws)) redirect(`/seller/${ws}`);
  return (
    <section className="hero">
      <h1>For API sellers</h1>
      <p className="tagline">See every API you sell with its health light, where it ranks against similar APIs, and a badge to show buyers it works.</p>
      <form action="/sellers" method="get" className="searchbox big">
        <label htmlFor="ws" className="sr-only">Your API.market workspace name</label>
        <span className="glass" aria-hidden="true">&gt;_</span>
        <input id="ws" name="ws" placeholder="your workspace, e.g. magicapi" required />
        <button type="submit" className="btn">Open -&gt;</button>
      </form>
    </section>
  );
}
