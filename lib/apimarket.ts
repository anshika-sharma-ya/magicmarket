// shortcut: gateway URL pattern taken from api.market's published MCP config (prod.api.market + x-api-market-key);
// confirm it with a real key in the API playground and change it here if it differs.
export const GATEWAY = 'https://prod.api.market/api/v1';

function key(): string {
  const k = process.env.API_MARKET_KEY;
  if (!k) throw new Error('API_MARKET_KEY is not set');
  return k;
}

export async function callGateway(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${GATEWAY}${path}`, {
    ...init,
    headers: { 'x-api-market-key': key(), 'content-type': 'application/json', ...init.headers },
    signal: init.signal ?? AbortSignal.timeout(30_000),
  });
}
