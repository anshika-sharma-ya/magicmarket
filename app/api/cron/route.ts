// Backup trigger for the nightly jobs: GitHub's own schedule never fired for this repo, so Vercel Cron
// (vercel.json) calls this once a day and it starts the crawl and status jobs through GitHub's API.
// Needs CRON_SECRET (Vercel sends it as a bearer token) and GITHUB_DISPATCH_TOKEN (a fine-grained token
// with Actions: write on this repo). Without them it does nothing.
export const dynamic = 'force-dynamic';

const REPO = 'anshika-sharma-ya/magicmarket';

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET, token = process.env.GITHUB_DISPATCH_TOKEN;
  if (!secret || !token) return Response.json({ error: 'not configured' }, { status: 503 });
  if (req.headers.get('authorization') !== `Bearer ${secret}`) return Response.json({ error: 'unauthorized' }, { status: 401 });

  const started: Record<string, number> = {};
  for (const job of ['crawl', 'probe']) {
    const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/jobs.yml/dispatches`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'magicmarket-cron' },
      body: JSON.stringify({ ref: 'main', inputs: { job } }),
    });
    started[job] = r.status; // 204 = started
  }
  return Response.json({ started });
}
