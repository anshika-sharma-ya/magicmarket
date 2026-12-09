import { sql } from './db.ts';
import type { Parsed } from './parse.ts';

// Upserts one parsed product page and records today's activity snapshot. Keeps the existing embedding.
export async function saveListing({ listing: l, plans, endpoints }: Parsed): Promise<void> {
  await sql.begin(async (tx) => {
    await tx`
      insert into listings (id, workspace, slug, title, description, categories, tags, rating, review_count,
                            total_calls, subscribers, text_hash, api_prefix, seller_updated_at, crawled_at)
      values (${l.id}, ${l.workspace}, ${l.slug}, ${l.title}, ${l.description}, ${l.categories}, ${l.tags},
              ${l.rating}, ${l.review_count}, ${l.total_calls}, ${l.subscribers}, ${l.text_hash}, ${l.api_prefix}, ${l.seller_updated_at}, now())
      on conflict (id) do update set
        title = excluded.title, description = excluded.description, categories = excluded.categories,
        tags = excluded.tags, rating = excluded.rating, review_count = excluded.review_count,
        total_calls = excluded.total_calls, subscribers = excluded.subscribers,
        text_hash = excluded.text_hash, api_prefix = excluded.api_prefix, seller_updated_at = excluded.seller_updated_at, crawled_at = now()`;
    await tx`delete from plans where listing_id = ${l.id}`;
    await tx`delete from endpoints where listing_id = ${l.id}`;
    if (plans.length) await tx`insert into plans ${tx(plans.map((p) => ({ listing_id: l.id, ...p })))} on conflict do nothing`;
    if (endpoints.length) await tx`insert into endpoints ${tx(endpoints.map((e) => ({ listing_id: l.id, ...e })))}`;
    await tx`
      insert into activity_snapshots (listing_id, total_calls, subscribers)
      values (${l.id}, ${l.total_calls}, ${l.subscribers})
      on conflict (listing_id, day) do update set total_calls = excluded.total_calls, subscribers = excluded.subscribers`;
  });
}
