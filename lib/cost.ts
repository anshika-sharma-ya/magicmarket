// Pure helpers shared by server pages and the compare table in the browser.
export type CostPlan = { name: string; monthly_usd: number | string; included_calls: number | string; per_call_usd: number | string | null };

// Cheapest plan for a month with `calls` calls: the subscription plus any overage. A plan with a hard
// limit below `calls` can't do it. Null when no plan can.
export function cheapestFor(plans: CostPlan[], calls: number): { plan: string; usd: number } | null {
  let best: { plan: string; usd: number } | null = null;
  for (const p of plans) {
    const monthly = Number(p.monthly_usd), included = Number(p.included_calls);
    const extra = Math.max(0, calls - included);
    if (extra > 0 && p.per_call_usd == null) continue;
    const usd = monthly + extra * Number(p.per_call_usd ?? 0);
    if (!best || usd < best.usd) best = { plan: p.name, usd };
  }
  return best;
}

// Titles on API.market often start with an emoji; the site's pixel style leaves them out.
export const noEmoji = (s: string) => s.replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}️‍⬅-⬇➡]/gu, '').replace(/\s+/g, ' ').trim();
