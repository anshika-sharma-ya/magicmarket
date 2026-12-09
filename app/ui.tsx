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
      <svg className="cover-art" viewBox="0 0 24 20" shapeRendering="crispEdges">
        {rack(3, 19, 2 + (h % 3), 'a', h)}{cable(9, 17, 19, h)}{plug(19, 17)}
      </svg>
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
      <span className="glass" aria-hidden="true">&gt;_</span>
      <input id="q-top" type="search" name="q" placeholder="search APIs" />
    </form>
  );
}

// Pixel art, drawn as rects on a 1-unit grid: server racks, cables with packets, a plug and a terminal.
const C = { body: '#2f5f52', unit: '#4f7f74', led: '#9fe0b0', coral: '#e8615a', sand: '#f1e3b8', screen: '#12332d', wire: '#12332d' };

function rack(x: number, base: number, units: number, key: string, seed = 0) {
  const top = base - units * 4 - 1;
  const out = [<rect key={`${key}b`} x={x} y={top} width={7} height={units * 4 + 1} fill={C.body} />];
  for (let u = 0; u < units; u++) {
    const y = top + 1 + u * 4;
    out.push(<rect key={`${key}u${u}`} x={x + 1} y={y} width={5} height={3} fill={C.unit} />);
    out.push(<rect key={`${key}l${u}`} x={x + 4} y={y + 1} width={1} height={1} fill={(seed >> u) & 1 ? C.coral : C.led} />);
  }
  return out;
}

// A wire at height y from x1 to x2, with packets spaced along it.
function cable(x1: number, y: number, x2: number, seed = 0, key = 'w') {
  const out = [<rect key={`${key}w`} x={x1} y={y} width={x2 - x1} height={1} fill={C.wire} />];
  for (let x = x1 + 2 + (seed % 3); x < x2 - 1; x += 5) {
    out.push(<rect key={`${key}p${x}`} x={x} y={y - 1} width={2} height={2} fill={(x + seed) % 2 ? C.coral : C.sand} />);
  }
  return out;
}

const plug = (x: number, y: number, key = 'p') => (
  <g key={key}>
    <rect x={x} y={y - 2} width={3} height={5} fill={C.body} />
    <rect x={x + 3} y={y - 1} width={1} height={1} fill={C.sand} /><rect x={x + 3} y={y + 1} width={1} height={1} fill={C.sand} />
  </g>
);

function terminal(x: number, base: number, key = 't') {
  return (
    <g key={key}>
      <rect x={x} y={base - 22} width={34} height={20} fill={C.body} />
      <rect x={x + 2} y={base - 20} width={30} height={15} fill={C.screen} />
      <rect x={x + 4} y={base - 18} width={10} height={1} fill={C.led} /><rect x={x + 4} y={base - 15} width={18} height={1} fill={C.sand} />
      <rect x={x + 4} y={base - 12} width={14} height={1} fill={C.led} /><rect x={x + 4} y={base - 9} width={2} height={2} fill={C.coral} />
      <rect x={x + 15} y={base - 2} width={4} height={2} fill={C.body} />
    </g>
  );
}

const tag = (x: number, y: number, text: string, key: string) => (
  <g key={key}>
    <rect x={x} y={y} width={text.length * 1.85 + 4} height={5} fill="#f3f1e4" />
    <text x={x + 2} y={y + 3.6} fill={C.screen} style={{ font: '3px monospace' }}>{text}</text>
  </g>
);

// The pixel "API floor" under every page: racks on the left, a terminal on the right, packets on the wire.
export function Scene() {
  return (
    <svg className="scene" viewBox="0 0 250 64" preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges" aria-hidden="true">
      {tag(30, 10, 'GET /search?q=pdf', 't1')}{tag(112, 20, '200 OK', 't2')}{tag(170, 8, '{ "light": "green" }', 't3')}
      {rack(8, 52, 8, 'r1', 5)}{rack(17, 52, 6, 'r2', 2)}{rack(26, 52, 9, 'r3', 9)}{rack(35, 52, 5, 'r4', 4)}
      {cable(42, 48, 196, 3, 'c1')}{plug(196, 48)}
      {terminal(204, 52)}
      <rect x={0} y={52} width={250} height={12} fill="#8fb5ad" />
      {[20, 60, 100, 140, 180, 220].map((x) => <rect key={`tr${x}`} x={x} y={56} width={24} height={0.7} fill="#d7e8e2" />)}
      {[40, 120, 200].map((x) => <rect key={`tv${x}`} x={x} y={56} width={0.7} height={6} fill="#d7e8e2" />)}
    </svg>
  );
}
