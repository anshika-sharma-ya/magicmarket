import type { Hit, Light } from '@/lib/search.ts';
import { LIGHT_LABEL } from '@/lib/health.ts';

const COVERS = ['#f4b6a8', '#bfd8cc', '#f1e3b8', '#a9cbc4', '#d9cfe8'];

// Listing descriptions are Markdown; cards and covers want plain words.
export const plain = (md: string) =>
  md.replace(/[#*_`>|\[\]]/g, ' ').replace(/\(https?:[^)]*\)/g, ' ').replace(/\b(Overview)\b/g, ' ').replace(/\s+/g, ' ').trim();

// API.market has no product images, so each listing gets a printed "cover" with a colour picked from its id.
export function Cover({ id, title, category, big = false, mini = false }: { id: string; title: string; category?: string; big?: boolean; mini?: boolean }) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const bg = COVERS[h % COVERS.length];
  const name = title.replace(/[^\p{L}\p{N}\s&.,:+-]/gu, '').trim();
  return (
    <div className={`cover${big ? ' big' : ''}${mini ? ' mini' : ''}`} style={{ background: bg }} aria-hidden="true">
      <span className="cover-title">{name}</span>
      {category && <span className="cover-cat">{category.replace(/-/g, ' ')}</span>}
      <svg className="cover-art" viewBox="0 0 24 20" shapeRendering="crispEdges">{pine(6 + (h % 4), 19, 13 + ((h >> 3) % 5))}{pine(16 + ((h >> 5) % 4), 19, 9 + ((h >> 7) % 6), 'b')}</svg>
    </div>
  );
}

export function LightTag({ light, activityOnly }: { light: Light; activityOnly?: boolean }) {
  return (
    <span className={`light ${light}`}>
      ● {LIGHT_LABEL[light]}{activityOnly && light !== 'unknown' ? ' · activity only' : ''}
    </span>
  );
}

export function Stars({ rating, count }: { rating: number | null; count: number }) {
  if (rating == null || count === 0) return <span className="quiet">no reviews yet</span>;
  const full = Math.round(rating);
  return (
    <span className="stars" aria-label={`${rating.toFixed(1)} out of 5 from ${count} reviews`}>
      {'★'.repeat(full)}<span className="off">{'★'.repeat(5 - full)}</span> {rating.toFixed(1)} ({count})
    </span>
  );
}

export function Card({ hit }: { hit: Hit }) {
  return (
    <article className="card">
      <a href={`/store/${hit.id}`} className="card-link">
        <Cover id={hit.id} title={hit.title} category={hit.categories[0]} />
        <span className="card-by">{hit.workspace}</span>
        <h3>{hit.title}</h3>
      </a>
      <p className="card-price">{hit.price}</p>
      <LightTag light={hit.light} />
    </article>
  );
}

export function CardRow({ title, hits }: { title: string; hits: Hit[] }) {
  if (!hits.length) return null;
  return (
    <section className="row">
      <h2 className="section-title">{title}</h2>
      <div className="cards">{hits.map((h) => <Card key={h.id} hit={h} />)}</div>
    </section>
  );
}

// The small search in the header; the home page has its own with filters.
export function SearchBox() {
  return (
    <form className="searchbox" action="/" method="get" role="search">
      <label htmlFor="q-top" className="sr-only">Search APIs</label>
      <span className="glass" aria-hidden="true">⌕</span>
      <input id="q-top" type="search" name="q" placeholder="search APIs" />
    </form>
  );
}

// Pixel pine: a trunk and stepped foliage, drawn as rects on a 1-unit grid.
function pine(cx: number, base: number, h: number, key = '') {
  const rects = [<rect key={`${key}t`} x={cx - 1} y={base - 3} width={2} height={3} fill="#7a4e45" />];
  const top = base - 3 - (h - 3);
  for (let y = top; y < base - 3; y++) {
    const r = y - top; // rows from the tip
    const half = 1 + (r % 4) + Math.floor(r / 4); // stepped tiers: 1,2,3,4, 2,3,4,5, ...
    rects.push(<rect key={`${key}d${y}`} x={cx - half} y={y} width={half * 2} height={1} fill="#4f7f74" />);
    if (half > 1) rects.push(<rect key={`${key}l${y}`} x={cx - half + 1} y={y} width={half - 1} height={1} fill="#9fc2a8" />);
  }
  return rects;
}

const cloud = (x: number, y: number, w: number, key: string) => (
  <g key={key} fill="#f3f1e4">
    <rect x={x} y={y + 4} width={w} height={6} />
    <rect x={x + 3} y={y + 1} width={w - 8} height={4} />
    <rect x={x + 6} y={y - 2} width={Math.max(4, w / 3)} height={4} />
  </g>
);

// The pixel lake scene under every page.
export function Scene() {
  const left = [[14, 30], [26, 22], [36, 18]];
  const right = [[198, 17], [210, 24], [224, 29], [236, 21]];
  return (
    <svg className="scene" viewBox="0 0 250 64" preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges" aria-hidden="true">
      {cloud(40, 18, 40, 'c1')}{cloud(150, 14, 46, 'c2')}{cloud(95, 26, 30, 'c3')}
      {left.map(([x, h], i) => pine(x, 50, h, `L${i}`))}
      {right.map(([x, h], i) => pine(x, 50, h, `R${i}`))}
      <rect x={4} y={50} width={88} height={3} fill="#7a6a6a" /><rect x={4} y={49} width={88} height={1} fill="#6f9a7c" />
      <rect x={170} y={50} width={78} height={3} fill="#7a6a6a" /><rect x={170} y={49} width={78} height={1} fill="#6f9a7c" />
      <rect x={60} y={46} width={2} height={3} fill="#e8615a" /><rect x={182} y={46} width={2} height={3} fill="#e8615a" />
      <rect x={0} y={53} width={250} height={11} fill="#8fb5ad" />
      {[[10, 56, 14], [40, 58, 8], [70, 55, 20], [120, 57, 12], [150, 59, 18], [200, 56, 10], [228, 58, 14]].map(([x, y, w]) => (
        <rect key={`w${x}`} x={x} y={y} width={w} height={0.6} fill="#d7e8e2" />
      ))}
    </svg>
  );
}
