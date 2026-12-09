import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { z } from 'zod';
import { search, getListing, related, track } from '@/lib/search.ts';

export const dynamic = 'force-dynamic';

function server() {
  const s = new McpServer({ name: 'magicmarket', version: '1.0.0' }); // keep in step with server.json

  s.registerTool('find_api', {
    title: 'Find an API',
    description: 'Search API.market for APIs that do a job described in plain English. Returns the best matches with price, '
      + 'usage, health light (green, amber, red, unknown) and the listing id to pass to get_api.',
    inputSchema: {
      query: z.string().min(1).max(300).describe('What you want to do, e.g. "flight status by flight number"'),
      free_only: z.boolean().optional().describe('Only APIs with a free tier'),
      max_price_per_call_usd: z.number().min(0).optional().describe('Only APIs with a per-call price at or below this'),
      limit: z.number().int().min(1).max(20).optional(),
    },
  }, async ({ query, free_only, max_price_per_call_usd, limit }) => {
    await track('mcp:find_api');
    const hits = await search(query, { freeOnly: free_only, maxPerCallUsd: max_price_per_call_usd, limit: limit ?? 5 });
    const results = hits.map(({ score, ...h }) => h);
    return { content: [{ type: 'text', text: JSON.stringify({ results }, null, 2) }] };
  });

  s.registerTool('get_api', {
    title: 'Get API details',
    description: 'Details of one API.market listing: plans, endpoints and health. Use the id returned by find_api.',
    inputSchema: { id: z.string().regex(/^[\w.-]+\/[\w.-]+$/).describe('Listing id, "<workspace>/<product>"') },
  }, async ({ id }) => {
    await track('mcp:get_api');
    const l = await getListing(id);
    if (!l) return { isError: true, content: [{ type: 'text', text: `No listing ${id}` }] };
    return { content: [{ type: 'text', text: JSON.stringify(l, null, 2) }] };
  });

  s.registerTool('similar_apis', {
    title: 'Find alternatives to an API',
    description: 'APIs on API.market that do the same job as a given listing, closest first, leaving out ones with a red '
      + 'health light. Use it when an API is down, too expensive or missing a feature.',
    inputSchema: {
      id: z.string().regex(/^[\w.-]+\/[\w.-]+$/).describe('Listing id, "<workspace>/<product>"'),
      limit: z.number().int().min(1).max(20).optional(),
    },
  }, async ({ id, limit }) => {
    await track('mcp:similar_apis');
    const results = (await related({ like: id, exclude: id, limit: limit ?? 5 })).map(({ score, ...h }) => h);
    return { content: [{ type: 'text', text: JSON.stringify({ results }, null, 2) }] };
  });

  return s;
}

// Stateless: a fresh server and transport per request, so it runs on serverless functions.
async function handle(req: Request) {
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server().connect(transport);
  return transport.handleRequest(req);
}

export { handle as GET, handle as POST, handle as DELETE };
