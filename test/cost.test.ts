import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cheapestFor, noEmoji } from '../lib/cost.ts';

const plans = [
  { name: 'Free', monthly_usd: 0, included_calls: 100, per_call_usd: null },
  { name: 'PAYG', monthly_usd: 0, included_calls: 0, per_call_usd: '0.01' },
  { name: 'Pro', monthly_usd: '20', included_calls: 10000, per_call_usd: '0.001' },
];

test('picks the cheapest plan for a monthly volume', () => {
  assert.deepEqual(cheapestFor(plans, 50), { plan: 'Free', usd: 0 });
  assert.deepEqual(cheapestFor(plans, 1000), { plan: 'PAYG', usd: 10 });
  assert.deepEqual(cheapestFor(plans, 20000), { plan: 'Pro', usd: 30 });
  assert.equal(cheapestFor([plans[0]], 101), null, 'hard limit exceeded');
});

test('strips emoji from titles', () => {
  assert.equal(noEmoji('🎭 Faceswap API'), 'Faceswap API');
  assert.equal(noEmoji('👩‍🦰➡️👩‍🦱 [NEW] Hair API'), '[NEW] Hair API');
  assert.equal(noEmoji('✂️🧹[NEW - V2] Object Remover'), '[NEW - V2] Object Remover');
});
