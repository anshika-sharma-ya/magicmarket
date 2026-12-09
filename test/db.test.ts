// Runs only when TEST_DATABASE_URL is set. It WIPES that database's public schema, so point it at a throwaway database.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const url = process.env.TEST_DATABASE_URL;
const skip = !url && 'TEST_DATABASE_URL not set';
if (url) {
  process.env.DATABASE_URL = url;
}

const { sql } = await import('../lib/db.ts');
const { saveListing } = await import('../lib/save.ts');
const { search, getListing, related, queryVector, sellerListings, refreshNicheRanks, track } = await import('../lib/search.ts');

const listing = (id: string, title: string, description: string, total_calls: number) => {
  const [workspace, slug] = id.split('/');
  return {
    listing: { id, workspace, slug, title, description, categories: ['test'], tags: [], rating: null, review_count: 0,
      total_calls, subscribers: 1, text_hash: id, api_prefix: id === 'free/flights' ? 'flightapi' : null, seller_updated_at: null },
    plans: [{ name: 'Basic', monthly_usd: 0, included_calls: id.startsWith('free') ? 100 : 0, per_call_usd: 0.01 }],
    endpoints: [{ method: 'GET', path: '/x' }],
  };
};

before(async () => {
  if (!url) return;
  await sql.unsafe('drop schema public cascade; create schema public;');
  await sql.unsafe(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  await saveListing(listing('free/flights', 'Flight status API', 'Live flight status by flight number', 1000));
  await saveListing(listing('paid/faceswap', 'Face swap video API', 'Swap faces in videos up to 4 minutes', 50));
  await saveListing(listing('paid/stale', 'Old flight tracker', 'Flight tracking that nobody uses', 10));
  // History: flights grew yesterday; stale has not grown for 40 days.
  await sql`insert into activity_snapshots values ('free/flights', current_date - 1, 900, 1)`;
  await sql`insert into activity_snapshots values ('paid/stale', current_date - 40, 10, 1)`;
});
after(() => sql.end());

test('full-text search finds the right API when listings have no embeddings', { skip }, async () => {
  const hits = await search('flight status by number');
  assert.equal(hits[0].id, 'free/flights');
  assert.ok(!hits.some((h) => h.id === 'paid/faceswap'));
});

test('health lights come from activity history', { skip }, async () => {
  const hits = await search('flight');
  const light = Object.fromEntries(hits.map((h) => [h.id, h.light]));
  assert.equal(light['free/flights'], 'green');
  assert.equal(light['paid/stale'], 'red');
  assert.equal((await search('face swap'))[0].light, 'unknown'); // one snapshot only
});

test('a listing with no new calls is not judged in its first week', { skip }, async () => {
  await sql`insert into activity_snapshots values ('paid/faceswap', current_date - 1, 50, 1)`;
  try {
    const [{ light }] = await sql`select light from listing_health where listing_id = 'paid/faceswap'`;
    assert.equal(light, 'unknown');
  } finally {
    await sql`delete from activity_snapshots where listing_id = 'paid/faceswap' and day < current_date`;
  }
});

test('red listings rank below healthy ones and filters apply', { skip }, async () => {
  assert.deepEqual((await search('flight')).map((h) => h.id), ['free/flights', 'paid/stale']);
  assert.deepEqual((await search('flight', { freeOnly: true })).map((h) => h.id), ['free/flights']);
  assert.deepEqual(await search('flight', { maxPerCallUsd: 0.001 }), []);
});

test('saving again replaces plans and keeps one snapshot per day', { skip }, async () => {
  await saveListing(listing('free/flights', 'Flight status API', 'Live flight status by flight number', 1100));
  const l = await getListing('free/flights');
  assert.equal(l!.plans.length, 1);
  assert.equal(l!.total_calls, 1100);
  const [{ n }] = await sql`select count(*)::int as n from activity_snapshots where listing_id = 'free/flights'`;
  assert.equal(n, 2);
});

test('related lists most-used listings, skipping red ones and the listing itself', { skip }, async () => {
  assert.deepEqual((await related({ limit: 5 })).map((h) => h.id), ['free/flights', 'paid/faceswap']);
  assert.deepEqual((await related({ categories: ['test'], exclude: 'free/flights' })).map((h) => h.id), ['paid/faceswap']);
});

test('similar APIs are ordered by embedding distance', { skip }, async () => {
  const at = (x: number) => `[${[x, 1, ...Array(382).fill(0)].join(',')}]`;
  await sql`update listings set embedding = ${at(0)}::vector where id = 'free/flights'`;
  await sql`update listings set embedding = ${at(0.1)}::vector where id = 'paid/stale'`;
  await sql`update listings set embedding = ${at(5)}::vector where id = 'paid/faceswap'`;
  // stale is closest but red, so faceswap is the only alternative
  assert.deepEqual((await related({ like: 'free/flights', exclude: 'free/flights' })).map((h) => h.id), ['paid/faceswap']);
  // seller page: most used first; faceswap (50 calls) ranks 2nd of its niche behind flights, stale 3rd
  await refreshNicheRanks();
  const paid = await sellerListings('paid');
  assert.deepEqual(paid.map((h) => [h.id, h.niche_rank]), [['paid/faceswap', 2], ['paid/stale', 3]]);
  await sql`update listings set embedding = null`;
});

test('usage counters add up per day and source', { skip }, async () => {
  await Promise.all([track('web'), track('web'), track('mcp:find_api')]);
  const rows = await sql`select source, hits from usage_daily order by source`;
  assert.deepEqual(rows.map((r) => [r.source, r.hits]), [['mcp:find_api', 1], ['web', 2]]);
});

test('query embeddings come from the cache', { skip }, async () => {
  const v = `[${Array(384).fill(0.1).join(',')}]`;
  await sql`insert into query_cache (q, embedding) values ('flight status', ${v}::vector)`;
  assert.ok(await queryVector('  Flight   STATUS '), 'normalised query hits the cache');
});

test('API.market status monitors drive the light: down is red, passing is green', { skip }, async () => {
  await sql`insert into status_monitors (monitor_id, name, up_24h, last_status) values
    (1, '/paid/stale/v1/track', 1, 1), (2, 'faceswap', 1, 0), (3, '/free/flightapi/status', 0.97, 1)`;
  try {
    const lights = Object.fromEntries((await sql<{ listing_id: string; light: string }[]>`
      select listing_id, light from listing_health`).map((r) => [r.listing_id, r.light]));
    assert.equal(lights['paid/stale'], 'green', 'passing monitor overrides 40 quiet days');
    assert.equal(lights['paid/faceswap'], 'red', 'bare-slug monitor that is down');
    assert.equal(lights['free/flights'], 'amber', 'monitor matched by api prefix, 97% up');
  } finally {
    await sql`delete from status_monitors`;
  }
});
