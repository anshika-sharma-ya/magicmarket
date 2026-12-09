import { search, related, topCategories, track, type Hit } from '@/lib/search.ts';
import { parseFilters } from '@/lib/filters.ts';
import { Cover, CardRow, LightTag, Stars, plain } from './ui.tsx';
import { ApiField } from './motion.tsx';

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const q = params.q?.trim() ?? '';
  const filters = parseFilters(params);
  let hits: Hit[] = [];
  let popular: Hit[] = [];
  let categories: string[] = [];
  let error = '';
  try {
    categories = await topCategories();
    if (q) [hits] = await Promise.all([search(q, filters), track('web')]);
    else popular = await related({ categories: filters.category ? [filters.category] : [], limit: 10 });
  } catch (e) {
    console.error(e);
    error = 'Search is unavailable right now. Please try again in a minute.';
  }

  return (
    <>
      <section className="hero">
        <ApiField />
        <h1>Find the right API, in plain English.</h1>
        <p className="tagline">Describe the job. MagicMarket searches every API.market listing and ranks it by relevance, usage and health.</p>
        <form action="/" method="get" role="search">
          <div className="searchbox big">
            <label htmlFor="q" className="sr-only">What do you want to do?</label>
            <span className="glass" aria-hidden="true">&gt;_</span>
            <input id="q" type="search" name="q" defaultValue={q} placeholder="e.g. swap a face in a 2-minute video" />
            <button type="submit" className="btn">Search -&gt;</button>
          </div>
          <div className="filters">
            <label><input type="checkbox" name="free" value="1" defaultChecked={filters.freeOnly} /> Free tier only</label>
            <label>Max $ per call <input type="number" name="max" step="0.0001" min="0" defaultValue={params.max ?? ''} /></label>
            <label>Category{' '}
              <select name="category" defaultValue={filters.category ?? ''}>
                <option value="">Any</option>
                {categories.map((c) => <option key={c} value={c}>{c.replace(/-/g, ' ')}</option>)}
              </select>
            </label>
          </div>
        </form>
        {!q && (
          <ul className="features">
            <li><pre aria-hidden="true">{' .--.\n( ?? )\n `--\\'}</pre><h2>Plain-English search</h2><p>Say what you need. Words and meaning both count.</p></li>
            <li><pre aria-hidden="true">{'+------+\n| ##-- |\n+------+'}</pre><h2>Health lights</h2><p>Usage, probes and API.market&apos;s status page, in one light.</p></li>
            <li><pre aria-hidden="true">{' [o_o]\n /|_|\\\n  / \\'}</pre><h2>Works in your agent</h2><p>The same search as an MCP tool for AI agents.</p></li>
          </ul>
        )}
      </section>

      {error && <p role="alert">{error}</p>}

      {q && !error && (
        <>
          <div className="results-head">
            <h2 className="section-title">Results for “{q}”</h2>
            <span className="quiet">{hits.length} found</span>
          </div>
          {hits.length === 0 && <p>No APIs match that yet. Try fewer or different words.</p>}
          <ol className="hits">
            {hits.map((h) => (
              <li key={h.id} className="hit">
                <a href={`/store/${h.id}`} tabIndex={-1} aria-hidden="true"><Cover id={h.id} title={h.title} mini /></a>
                <div>
                  <h2><a href={`/store/${h.id}`}>{h.title}</a></h2>
                  <div className="meta">
                    <span>by {h.workspace}</span>
                    <span>{h.total_calls.toLocaleString('en-US')} calls</span>
                    <Stars rating={h.rating} count={h.review_count} />
                  </div>
                  <p>{plain(h.description)}</p>
                </div>
                <div className="side">
                  <span className="price-box">{h.price}</span>
                  <LightTag light={h.light} activityOnly={h.activity_only} />
                </div>
              </li>
            ))}
          </ol>
        </>
      )}

      {!q && !error && (
        <CardRow title={filters.category ? `Most used in ${filters.category.replace(/-/g, ' ')}` : 'Most used APIs'} hits={popular} />
      )}
    </>
  );
}
