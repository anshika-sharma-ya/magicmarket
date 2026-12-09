import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseProductPage, productUrls } from '../lib/parse.ts';

// Shape copied from a real api.market product page (Dec 2026), values made up.
const page = (product: unknown, extra: object = {}) =>
  `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
    props: { pageProps: { publicProduct: product, reviews: [{ rating: 5 }, { rating: 3 }], averageRating: 4, ...extra } },
  })}</script></html>`;

const product = {
  slug: 'flights', updatedAt: '2026-11-10T07:26:45.552Z', title: 'Flight API', description: 'Flight status by number', deletedAt: null,
  categories: ['flight-aviation'], metaTags: ['flight api'],
  workspace: { slug: 'acme' },
  analytics: [{ totalApiCalls: 1200, totalSubscribers: 30, totalRevenue: 999 }],
  pricingPlans: [
    { currentProductConfig: { name: 'Basic', access: 'public', apiPrefix: 'flightapi',
      pricingPlanConfig: { aPILimitType: 'HARD', apiCallLimit: '400', subscriptionPricePerMonth: '0', apiSoftLimitOverHead: 0.001 },
      endpoints: [{ path: '/flights/{n}', requestType: 'get' }] } },
    { currentProductConfig: { name: 'PAYG', access: 'public',
      pricingPlanConfig: { aPILimitType: 'SOFT', apiCallLimit: 0, subscriptionPricePerMonth: 0, apiSoftLimitOverHead: '0.005' },
      endpoints: [{ path: '/flights/{n}', requestType: 'get' }, { path: '/airports', requestType: 'post' }] } },
    { currentProductConfig: { name: 'Secret', access: 'private', pricingPlanConfig: {}, endpoints: [{ path: '/admin', requestType: 'get' }] } },
  ],
};

test('parses a product page into listing, plans and endpoints', () => {
  const r = parseProductPage(page(product))!;
  assert.equal(r.listing.id, 'acme/flights');
  assert.equal(r.listing.total_calls, 1200);
  assert.equal(r.listing.api_prefix, 'flightapi');
  assert.equal(r.listing.seller_updated_at, '2026-11-10T07:26:45.552Z');
  assert.equal(r.listing.review_count, 2);
  assert.equal(r.listing.rating, 4);
  assert.ok(!JSON.stringify(r).includes('999'), 'revenue must never be kept');
  assert.deepEqual(r.plans, [
    { name: 'Basic', monthly_usd: 0, included_calls: 400, per_call_usd: null },
    { name: 'PAYG', monthly_usd: 0, included_calls: 0, per_call_usd: 0.005 },
  ]);
  assert.deepEqual(r.endpoints, [{ method: 'GET', path: '/flights/{n}' }, { method: 'POST', path: '/airports' }]);
});

test('hash changes when searchable text changes, not when counts change', () => {
  const a = parseProductPage(page(product))!.listing.text_hash;
  const b = parseProductPage(page({ ...product, analytics: [{ totalApiCalls: 5 }] }))!.listing.text_hash;
  const c = parseProductPage(page({ ...product, title: 'Other' }))!.listing.text_hash;
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test('skips pages that are not live products', () => {
  assert.equal(parseProductPage('<html></html>'), null);
  assert.equal(parseProductPage(page({ ...product, deletedAt: '2026-01-01' })), null);
  assert.equal(parseProductPage(page(null)), null);
});

test('keeps only product URLs from the sitemap', () => {
  const xml = ['https://api.market', 'https://api.market/store/acme', 'https://api.market/store/acme/flights', 'https://api.market/blog/x/y']
    .map((u) => `<url><loc>${u}</loc></url>`).join('');
  assert.deepEqual(productUrls(xml), ['https://api.market/store/acme/flights']);
});
