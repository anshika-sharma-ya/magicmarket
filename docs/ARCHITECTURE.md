# MagicMarket architecture

MagicMarket is a search and health layer over API.market's public catalog. Describe a job in plain English and get the right API back, ranked by relevance, activity and health, on the website or as a tool inside an AI agent (MCP).

Unofficial prototype, not affiliated with API.market.

## System

```
API.market pages ──► Crawler (nightly) ──► Embedder ──┐
status.api.market ─► Prober (hourly) ◄──► API.market gateway
                                                      ▼
                                   Postgres + pgvector (Neon)
                                                      ▼
                     Next.js on Vercel: website + MCP server (/mcp)
                                 ▲                         ▲
                       people in a browser          AI agents
```

Data flows one way. The database is the only shared state; the website and the MCP server only read it, and both call the same `search()` function.

## Layout

| Path | What |
| --- | --- |
| `app/` | Next.js pages and routes: search page, listing page, `/api/search`, `/badge/...svg`, `/mcp` |
| `lib/` | Shared code: `db`, `apimarket` (gateway client), `embed` (local embedding model), `parse` (product page → rows), `save`, `search`, `filters`, `health` |
| `scripts/` | Jobs run by GitHub Actions: `migrate`, `crawl`, `embed`, `probe`; plus `eval` for search quality |
| `test/` | Unit tests, and database tests that run when `TEST_DATABASE_URL` is set |
| `db/schema.sql` | Tables, indexes and health views |
| `eval/queries.json` | Labelled queries for measuring search quality |
| `.github/workflows/` | `jobs.yml` (crawl, embed, probe on a schedule), `ci.yml` (typecheck and tests) |

## Data source

- `sitemap.xml` lists about 2,400 product pages at `/store/<workspace>/<product>`.
- `robots.txt` allows them, blocks `/api/`, `/seller/`, `/account/`, and asks for `Crawl-delay: 1`. The crawler waits 1 s between requests.
- Each page embeds its data in `__NEXT_DATA__`: title, description, categories, tags, reviews, pricing plans with endpoints, and analytics (total calls, subscribers).
- The same data includes each listing's total revenue. MagicMarket never stores it.

## Data model

| Table | One row per |
| --- | --- |
| `listings` | product page, with full-text `tsvector` and `embedding vector(384)` |
| `endpoints` | endpoint of a listing |
| `plans` | pricing plan: monthly price, included calls, price per extra call |
| `activity_snapshots` | listing per day: total calls, subscribers |
| `probe_targets` | endpoint we call to check health |
| `probes` | one probe run: status, latency, ok |
| `status_monitors` | API.market's own uptime monitors: 24h uptime, last status |
| `query_cache` | cached query embeddings |

## Search

1. Postgres full-text search and pgvector nearest neighbours, merged with reciprocal rank fusion.
2. Filters first: free tier only, max price per call, category.
3. Small boosts for calls (log), rating and health. Red health is pushed down, never removed.
4. If the embedding model can't load, search falls back to full-text only.

Embeddings are free: all-MiniLM-L6-v2 (384 dimensions) runs locally through transformers.js, in the nightly job for listings and in the server for queries. The 23 MB model downloads from Hugging Face on first use and is cached in `/tmp`. Repeat queries come from `query_cache`. The API.market key is only used for health probes.

## Health

| Signal | Covers | Green | Amber | Red |
| --- | --- | --- | --- | --- |
| Activity | every listing | calls grew in the last 7 days | no growth for 7 to 30 days | no growth for 30+ days |
| Status page | listings API.market monitors itself on status.api.market | passing, 99%+ up over 24h | 95 to 99% | down now, or under 95% |
| Probe | listings in `probe_targets` | 99%+ ok over 7 days | 95 to 99% | under 95% |

The status page is checked first, then probes, then activity. A passing status monitor turns the light green even when calls are flat, because it is a live check. A listing without probes or a monitor is judged on calls alone, and its label says so ("Called this week", "No calls for 7+ days", "No calls for 30+ days"). It stays grey ("Watching for calls") until it has two daily snapshots, and, if its calls have not grown, until it has been watched for 7 days. Most listings get only a few calls a month, so a quiet first week says nothing. Thresholds are starting guesses.

## Configuration

| Variable | Used by |
| --- | --- |
| `DATABASE_URL` | everything |
| `API_MARKET_KEY` | prober only (optional) |
| `PROBE_MONTHLY_BUDGET_USD` | prober: stops when this month's probe spend would pass it (default 0: probes are off) |
| `CRON_SECRET` | Vercel only: Vercel Cron sends it to `/api/cron`, the daily backup trigger (optional) |
| `GITHUB_DISPATCH_TOKEN` | Vercel only: fine-grained GitHub token with Actions read and write on this repo, used by `/api/cron` to start the crawl and status jobs (optional) |
