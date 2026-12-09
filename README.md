# MagicMarket

Find the right API on [API.market](https://api.market) by describing what you want to do. Results are ranked by relevance, usage and health, on a website and as an MCP server for AI agents.

Unofficial prototype, not affiliated with API.market.

[![Live demo](https://img.shields.io/badge/live-magicmarket--app.vercel.app-5f9a6e?style=flat)](https://magicmarket1.vercel.app)
[![CI](https://github.com/anshika-sharma-ya/magicmarket/actions/workflows/ci.yml/badge.svg)](https://github.com/anshika-sharma-ya/magicmarket/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Postgres](https://img.shields.io/badge/Postgres-pgvector-4169e1?logo=postgresql&logoColor=white)
![MCP](https://img.shields.io/badge/MCP-server-f26b3a)
[![Stars](https://img.shields.io/github/stars/anshika-sharma-ya/magicmarket?style=flat)](https://github.com/anshika-sharma-ya/magicmarket/stargazers)

## Preview

**Try it live: [magicmarket1.vercel.app](https://magicmarket1.vercel.app)**

[![Searching "convert a word document to pdf" on MagicMarket](docs/screenshots/search.png)](https://magicmarket1.vercel.app/?q=convert+a+word+document+to+pdf)

![Free tier only: searching for a throwaway email checker](docs/screenshots/free-tier.png)

<sub>Real results from the live site for "convert a word document to pdf" and "check if an email address is a throwaway" with Free tier only (crawled 2026-12-09). Listings with no status monitor read "Watching for calls" until their call counts have been tracked long enough to judge.</sub>

The same search from an AI agent:

```bash
claude mcp add magicmarket --transport http https://magicmarket1.vercel.app/mcp
# then ask: "find me a free API that converts Word files to PDF"
```

## At a glance

| | |
| --- | --- |
| Catalog | Every product page in API.market's sitemap (about 2,400 listings), crawled nightly |
| Search | Hybrid: Postgres full-text + pgvector (384-dim embeddings from a free local model, all-MiniLM-L6-v2), merged with reciprocal rank fusion |
| Filters | Free tier only, max price per call, category |
| Compare | `/compare` puts an API beside up to 3 similar ones: a calls-per-month slider prices each on its cheapest plan, the best value in each row is marked, and APIs can be added or removed |
| Sellers | `/sellers`: a seller types their workspace and sees every API they sell with its light, its rank by calls among 10 similar APIs, and a README badge |
| Stats | `/stats`: searches and agent calls per day (counts only, no query text or IPs) and catalogue coverage |
| Agent tools | 3 MCP tools: `find_api`, `get_api`, `similar_apis` |
| Health signals | All free: API.market status page (hourly), call growth (daily), last seller update (daily). Paid probes exist but are off (budget $0) |
| Search quality | 30 labelled queries in `eval/queries.json`, run with `npm run eval` |
| Tests | 20 (10 unit, 10 database tests that run with `TEST_DATABASE_URL`) |
| Cost | $0: embeddings run locally, hosting is on free tiers, and the prober budget (`PROBE_MONTHLY_BUDGET_USD`) is 0 |

## Why it works better than the marketplace's own search

| | Keyword search on a marketplace | MagicMarket |
| --- | --- | --- |
| Query | You need the right words ("docx2pdf") | Describe the job in plain English; vectors catch the meaning, full-text catches exact names |
| Ranking | Match only | Relevance, then small boosts for usage (log of calls), rating and health. Red health is pushed down, never hidden |
| Price | Open each listing to compare plans | One comparable line per result: free calls, cheapest per-call price, cheapest monthly plan |
| Is it alive? | Not shown | A health light per listing, from live status checks, probes or call growth, with a badge you can embed |
| For AI agents | Scrape the site | A remote MCP server; the website and `/mcp` call the same `search()` function |
| When things fail | Search breaks | If the embedding model can't load, search falls back to full-text instead of erroring |
| Data care | Varies | Respects `robots.txt` and `Crawl-delay: 1`; never stores the revenue figure that listing pages expose |

How it is built: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run it locally

Needs Node 22 and Postgres 16 with [pgvector](https://github.com/pgvector/pgvector).

```bash
npm install
cp .env.example .env.local        # then fill in the two values
export $(cat .env.local | xargs)
npm run db:migrate                # create tables (safe to re-run)
npm run crawl -- 50               # crawl 50 listings; no number = all, about 40 minutes
npm run embed                     # embed new or changed listings
npm run dev                       # http://localhost:3000
```

Search needs no API key: embeddings run locally. `API_MARKET_KEY` is only used by the health prober.

## Use it from an AI agent

The live server is `https://magicmarket1.vercel.app/mcp` (streamable HTTP, no auth). Tools:

- `find_api(query, free_only?, max_price_per_call_usd?, limit?)`
- `get_api(id)`
- `similar_apis(id, limit?)`: alternatives to a listing, closest first, red lights left out

Registry name: `io.github.anshika-sharma-ya/magicmarket` (see `server.json`). The `publish-mcp` workflow lists it in the [official MCP Registry](https://registry.modelcontextprotocol.io) when run by hand.

| Client | How to add it |
| --- | --- |
| Claude Code | `claude mcp add magicmarket --transport http https://magicmarket1.vercel.app/mcp` |
| Claude (web or desktop) | Settings → Connectors → Add custom connector → paste the URL above |
| Cursor | Add to `.cursor/mcp.json`: `{"mcpServers": {"magicmarket": {"url": "https://magicmarket1.vercel.app/mcp"}}}` |
| Anything else | POST JSON-RPC to the URL with `Accept: application/json, text/event-stream` |

## Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fanshika-sharma-ya%2Fmagicmarket&env=DATABASE_URL&envDescription=Neon%20connection%20string&project-name=magicmarket)

The button does step 2 for you; steps 1 and 3 are still needed.

1. Create a Neon Postgres database and copy its connection string.
2. Import this repo in Vercel and set `DATABASE_URL` as an environment variable.
3. In GitHub, add `DATABASE_URL` (and `API_MARKET_KEY` if you want paid health probes) under Settings → Secrets and variables → Actions. The `jobs` workflow then crawls nightly and probes hourly. Run it once by hand from the Actions tab to fill the database.

## Health probes

API.market's own status page (status.api.market) is read hourly for free by `npm run status`, so the listings it monitors get a live light with no key and no spend.


Probes make real paid calls, so targets are added by hand after checking the URL works in the API.market playground:

```sql
insert into probe_targets (listing_id, method, url, body, cost_usd)
values ('aedbx/aerodatabox', 'GET', '<gateway URL from the playground>', null, 0);
```

`cost_usd` is what one call costs on your plan (0 on a free tier). The prober stops for the month once the next call would pass `PROBE_MONTHLY_BUDGET_USD` (default $0, so nothing is spent unless you raise it).

## Tests

```bash
npm test                                              # unit tests
TEST_DATABASE_URL=postgres://... npm test             # also database tests; WIPES that database
npm run eval                                          # search quality on eval/queries.json (needs a crawled DATABASE_URL)
```
