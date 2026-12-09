// Hourly: call each enabled probe target once and record the result, stopping at the monthly budget.
// Add targets by hand (see README) after checking the URL in the API.market playground.
import { sql } from '../lib/db.ts';

const BUDGET_USD = Number(process.env.PROBE_MONTHLY_BUDGET_USD ?? 0);
const key = process.env.API_MARKET_KEY;
if (!key) throw new Error('API_MARKET_KEY is not set');

const [{ spent }] = await sql<{ spent: string }[]>`
  select coalesce(sum(t.cost_usd), 0) as spent
  from probes p join probe_targets t on t.id = p.target_id
  where p.at >= date_trunc('month', now())`;
let spend = Number(spent);

const targets = await sql<{ id: number; method: string; url: string; body: unknown; cost_usd: string }[]>`
  select id, method, url, body, cost_usd from probe_targets where enabled order by cost_usd, id`;
console.log(`${targets.length} targets, $${spend.toFixed(4)} of $${BUDGET_USD} spent this month`);

let ran = 0;
for (const t of targets) {
  const cost = Number(t.cost_usd);
  if (spend + cost > BUDGET_USD) { console.log(`budget reached, skipping target ${t.id} and the rest`); break; }
  const started = Date.now();
  let status: number | null = null, ok = false, error: string | null = null;
  try {
    const r = await fetch(t.url, {
      method: t.method,
      headers: { 'x-api-market-key': key, 'content-type': 'application/json' },
      body: t.body == null ? undefined : JSON.stringify(t.body),
      signal: AbortSignal.timeout(30_000),
    });
    status = r.status;
    const text = await r.text();
    ok = r.ok;
    if (ok) try { JSON.parse(text); } catch { ok = false; error = 'response is not JSON'; }
    if (!r.ok) error = text.slice(0, 300);
  } catch (e) {
    error = (e as Error).message;
  }
  await sql`insert into probes (target_id, status, latency_ms, ok, error)
            values (${t.id}, ${status}, ${Date.now() - started}, ${ok}, ${error})`;
  spend += cost;
  ran++;
}
console.log(`ran ${ran} probes`);
await sql.end();
