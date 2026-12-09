import { ImageResponse } from 'next/og';

export const OG_SIZE = { width: 1200, height: 630 };
const LIGHT = { green: '#15803d', amber: '#b45309', red: '#b91c1c', unknown: '#6b7280' } as const;

// One share card layout in the site's colours: sage, deep green ink, coral accent.
export function card({ kicker, title, lines, light }: { kicker: string; title: string; lines: string[]; light?: { color: keyof typeof LIGHT; label: string } }) {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#d3e4dc', color: '#12332d', padding: 64, fontFamily: 'monospace' }}>
        <div style={{ display: 'flex', fontSize: 30, fontWeight: 700 }}>
          <span style={{ color: '#e8615a', marginRight: 14 }}>[&gt;_]</span>MagicMarket
          <span style={{ marginLeft: 'auto', fontSize: 24, fontWeight: 400, color: '#4f6a63' }}>{kicker}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: title.length > 60 ? 48 : 60, fontWeight: 700, lineHeight: 1.15 }}>{title}</div>
          {lines.map((l) => <div key={l} style={{ fontSize: 28, color: '#4f6a63', marginTop: 16 }}>{l}</div>)}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', fontSize: 28 }}>
          {light && (
            <div style={{ display: 'flex', alignItems: 'center', background: '#f7faf8', borderRadius: 999, padding: '10px 24px' }}>
              <div style={{ width: 18, height: 18, borderRadius: 9, background: LIGHT[light.color], marginRight: 12 }} />
              {light.label}
            </div>
          )}
          <span style={{ marginLeft: 'auto', color: '#4f6a63', fontSize: 24 }}>magicmarket1.vercel.app</span>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
