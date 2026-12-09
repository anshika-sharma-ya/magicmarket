import type { ReactNode } from 'react';
import { JetBrains_Mono } from 'next/font/google';
import { Scene, SearchBox } from './ui.tsx';
import './globals.css';

export const metadata = {
  title: 'MagicMarket: find the right API in plain English',
  description: 'Search API.market listings by what you want to do, ranked by relevance, usage and health. Unofficial prototype.',
};

const mono = JetBrains_Mono({ weight: ['400', '700', '800'], subsets: ['latin'], variable: '--font-mono' });

const REPO = 'https://github.com/anshika-sharma-ya/magicmarket';

export default function RootLayout({ children }: { children: ReactNode }) {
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
              <a href={REPO}>Source code</a>
            </div>
            <p className="quiet">Unofficial prototype, not affiliated with API.market. Data from public API.market listings.</p>
          </footer>
        </div>
      </body>
    </html>
  );
}
