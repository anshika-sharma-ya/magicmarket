// After each crawl: embed listings whose searchable text changed since their last embedding.
import { sql } from '../lib/db.ts';
import { embed, toVector } from '../lib/embed.ts';
import { embedText } from '../lib/parse.ts';
import { refreshNicheRanks } from '../lib/search.ts';

const BATCH = 32;
let done = 0;
for (;;) {
  const rows = await sql<{ id: string; title: string; tags: string[]; categories: string[]; description: string; text_hash: string }[]>`
    select id, title, tags, categories, description, text_hash from listings
    where embedded_hash is distinct from text_hash limit ${BATCH}`;
  if (!rows.length) break;
  const vectors = await embed(rows.map(embedText));
  for (const [i, r] of rows.entries()) {
    await sql`update listings set embedding = ${toVector(vectors[i])}::vector, embedded_hash = ${r.text_hash} where id = ${r.id}`;
  }
  done += rows.length;
  console.log(`embedded ${done}`);
}
console.log(`done, ${done} listings embedded`);
await refreshNicheRanks(); // call counts change nightly even when no text did
await sql.end();
