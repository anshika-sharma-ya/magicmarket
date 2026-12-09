import { card, OG_SIZE } from './og.tsx';

export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = 'MagicMarket: say what you need, get the right API';

export default function Image() {
  return card({
    kicker: 'for people and AI agents',
    title: 'Say what you need. Get the right API.',
    lines: ['Every API.market listing, ranked by meaning, usage and health.', 'Also an MCP server: find_api, get_api, similar_apis.'],
  });
}
