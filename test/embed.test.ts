// Downloads the model from Hugging Face, so it runs only where EMBED_TEST=1 (CI).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const skip = process.env.EMBED_TEST !== '1' && 'EMBED_TEST not set';

test('local model gives 384-dim unit vectors that put similar texts closer', { skip }, async () => {
  const { embed } = await import('../lib/embed.ts');
  const [a, b, c] = await embed(['swap a face in a video', 'FaceSwap video API', 'live football scores']);
  assert.equal(a.length, 384);
  assert.ok(Math.abs(Math.hypot(...a) - 1) < 1e-3);
  const dot = (x: number[], y: number[]) => x.reduce((s, v, i) => s + v * y[i], 0);
  assert.ok(dot(a, b) > dot(a, c));
});
