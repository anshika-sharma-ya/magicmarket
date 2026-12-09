'use client';
import { useEffect, useState } from 'react';
import { cheapestFor, type CostPlan } from '@/lib/cost.ts';
import { lightLabel } from '@/lib/health.ts';
import type { Light } from '@/lib/search.ts';

export type Item = {
  id: string; title: string; workspace: string; light: Light; activity_only: boolean; status_up_24h: number | null;
  price: string; total_calls: number; subscribers: number; rating: number | null; review_count: number;
  endpoints: number; plans: CostPlan[]; url: string; seller_updated_at: string | null;
};

const n = (v: number) => v.toLocaleString('en-US');
const usd = (v: number) => (v === 0 ? 'free' : `$${v < 10 ? v.toFixed(2) : n(Math.round(v))}`);
const PRESETS = [100, 1_000, 10_000, 100_000];
const LIGHT_SCORE: Record<Light, number> = { green: 3, amber: 2, unknown: 1, red: 0 };
const href = (ids: string[]) => `/compare?ids=${ids.join(',')}`;

// Index of the best value in a row, or -1 when nobody stands out (all equal or missing).
function best(values: (number | null)[], lower = false): number {
  const known = values.filter((v): v is number => v != null);
  if (known.length < 2 || known.every((v) => v === known[0])) return -1;
  const target = lower ? Math.min(...known) : Math.max(...known);
  return values.indexOf(target);
}

export function CompareTable({ items }: { items: Item[] }) {
  const [calls, setCalls] = useState(1_000);
  const ids = items.map((i) => i.id);
  const costs = items.map((i) => cheapestFor(i.plans, calls));

  const rows: { label: string; hint?: string; values: (number | null)[]; lower?: boolean; cell: (i: Item, k: number) => React.ReactNode }[] = [
    { label: `Cost for ${n(calls)} calls/month`, hint: 'Cheapest plan for that volume, including extra calls', values: costs.map((c) => c?.usd ?? null), lower: true,
      cell: (_, k) => (costs[k] ? <><strong>{usd(costs[k]!.usd)}</strong><span className="sub">on {costs[k]!.plan}</span></> : <span className="quiet">over every plan's limit</span>) },
    { label: 'Health', values: items.map((i) => LIGHT_SCORE[i.light]),
      cell: (i) => <span className={`light ${i.light}`}>● {lightLabel(i.light, i.activity_only)}</span> },
    { label: 'API.market uptime, 24h', values: items.map((i) => i.status_up_24h),
      cell: (i) => (i.status_up_24h == null ? <span className="quiet">not monitored</span> : `${(i.status_up_24h * 100).toFixed(1)}%`) },
    { label: 'Last updated by seller', hint: 'When the seller last changed the listing on API.market',
      values: items.map((i) => (i.seller_updated_at ? Date.parse(i.seller_updated_at) : null)),
      cell: (i) => (i.seller_updated_at ? i.seller_updated_at.slice(0, 10) : <span className="quiet">not seen yet</span>) },
    { label: 'Calls so far', hint: 'How much buyers already use it', values: items.map((i) => i.total_calls), cell: (i) => n(i.total_calls) },
    { label: 'Subscribers', values: items.map((i) => i.subscribers), cell: (i) => n(i.subscribers) },
    { label: 'Rating', values: items.map((i) => (i.review_count ? i.rating : null)),
      cell: (i) => (i.review_count ? `${'★'.repeat(Math.round(i.rating ?? 0))} ${i.rating?.toFixed(1)} (${i.review_count})` : <span className="quiet">no reviews yet</span>) },
    { label: 'Endpoints', values: items.map((i) => i.endpoints), cell: (i) => i.endpoints },
    { label: 'Plans', values: [], cell: (i) => <span className="sub">{i.price}</span> },
  ];

  return (
    <>
      <div className="calc panel">
        <label htmlFor="calls">Calls per month</label>
        <input id="calls" type="range" min={1} max={6} step={0.01} value={Math.log10(calls)}
          onChange={(e) => setCalls(Math.round(10 ** Number(e.target.value)))} aria-valuetext={`${n(calls)} calls`} />
        <input type="number" min={1} value={calls} onChange={(e) => setCalls(Math.max(1, Number(e.target.value) || 1))} aria-label="Calls per month" />
        <div className="presets">
          {PRESETS.map((p) => <button key={p} type="button" className={p === calls ? 'on' : ''} onClick={() => setCalls(p)}>{n(p)}</button>)}
        </div>
      </div>

      <div className="panel compare">
        <table>
          <thead>
            <tr>
              <th />
              {items.map((i) => (
                <th key={i.id} scope="col">
                  <a href={`/store/${i.id}`}>{i.title}</a>
                  <span className="sub">{i.workspace}</span>
                  {items.length > 2 && <a className="remove" href={href(ids.filter((x) => x !== i.id))} aria-label={`Remove ${i.title}`}>×</a>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const win = best(r.values, r.lower);
              return (
                <tr key={r.label}>
                  <th scope="row" title={r.hint}>{r.label}</th>
                  {items.map((i, k) => <td key={i.id} className={k === win ? 'win' : ''}>{r.cell(i, k)}{k === win && <span className="badge-best">best</span>}</td>)}
                </tr>
              );
            })}
            <tr>
              <th />
              {items.map((i) => <td key={i.id}><a className="btn ghost" href={i.url}>Open on API.market</a></td>)}
            </tr>
          </tbody>
        </table>
      </div>
      {items.length < 4 && <AddApi ids={ids} />}
    </>
  );
}

// Search box that adds a fourth (or third) API to the comparison.
function AddApi({ ids }: { ids: string[] }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<{ id: string; title: string; workspace: string }[]>([]);
  useEffect(() => {
    if (q.trim().length < 3) return setHits([]);
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?limit=5&q=${encodeURIComponent(q)}`, { signal: ctl.signal })
        .then((r) => r.json()).then((d) => setHits((d.results ?? []).filter((h: { id: string }) => !ids.includes(h.id))))
        .catch(() => {});
    }, 300);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q, ids]);
  return (
    <div className="add-api">
      <div className="searchbox">
        <span className="glass" aria-hidden="true">+</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="add another API to compare" aria-label="Add another API to compare" />
      </div>
      {hits.length > 0 && (
        <ul>{hits.map((h) => <li key={h.id}><a href={href([...ids, h.id])}>{h.title} <span className="sub">{h.workspace}</span></a></li>)}</ul>
      )}
    </div>
  );
}
