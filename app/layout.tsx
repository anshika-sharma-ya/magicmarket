import type { ReactNode } from 'react';
import { JetBrains_Mono } from 'next/font/google';
import { Scene, SearchBox } from './ui.tsx';
import { sql } from '@/lib/db.ts';
import { SITE } from '@/lib/site.ts';
import './globals.css';

export const metadata = {
  metadataBase: new URL(SITE),
  title: 'MagicMarket: say what you need, get the right API',
  description: 'Search API.market listings by what you want to do, ranked by relevance, usage and health. Unofficial prototype.',
};

const mono = JetBrains_Mono({ weight: ['400', '700', '800'], subsets: ['latin'], variable: '--font-mono' });

const REPO = 'https://github.com/anshika-sharma-ya/magicmarket';

// "Listings updated 3 hours ago"; empty when the database can't be reached (e.g. prerendering at build).
async function freshness(): Promise<string> {
  try {
    const [{ at }] = await sql<{ at: Date | null }[]>`select max(crawled_at) as at from listings`;
    if (!at) return '';
    const h = Math.floor((Date.now() - at.getTime()) / 3_600_000);
    return `Listings updated ${h < 1 ? 'within the hour' : h === 1 ? '1 hour ago' : `${h} hours ago`}.`;
  } catch {
    return '';
  }
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const updated = await freshness();
  return (
    <html lang="en" className={mono.variable}>
      <body>
        <div className="frame">
          <header className="top">
            <a href="/" className="logo" aria-label="MagicMarket home"><span aria-hidden="true">[&gt;_]</span> MagicMarket</a>
            <nav className="nav">
              <a href="/">Search</a>
              <a href={`${REPO}/blob/main/docs/ARCHITECTURE.md`}>How it works</a>
              <a href={`${REPO}#use-it-from-an-ai-agent`}>For agents (MCP)</a>
              <a href="/sellers">For sellers</a>
            </nav>
            <div className="top-search"><SearchBox /></div>
          </header>
          <main>{children}</main>
          <Scene />
          <footer className="foot">
            <a href="/" className="logo" aria-label="MagicMarket home"><span aria-hidden="true">[&gt;_]</span> MagicMarket</a>
            <div>
              <a href="/">Search</a><br />
              <a href={`${REPO}/blob/main/docs/ARCHITECTURE.md`}>How it works</a><br />
              <a href={REPO}>Source code</a><br />
              <a href="/stats">Stats</a>
            </div>
            <p className="quiet">Unofficial prototype, not affiliated with API.market. Data from public API.market listings. {updated}</p>
          </footer>
        </div>
      </body>
    </html>
  );
}
