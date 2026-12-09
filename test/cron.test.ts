import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GET } from '../app/api/cron/route.ts';

test('cron trigger refuses to run unconfigured or without the secret', async () => {
  delete process.env.CRON_SECRET;
  assert.equal((await GET(new Request('http://x/api/cron'))).status, 503);
  process.env.CRON_SECRET = 's3cret';
  process.env.GITHUB_DISPATCH_TOKEN = 't';
  assert.equal((await GET(new Request('http://x/api/cron', { headers: { authorization: 'Bearer nope' } }))).status, 401);
  assert.equal((await GET(new Request('http://x/api/cron'))).status, 401);
});
