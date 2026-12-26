import { readFileSync } from 'node:fs';

const pages = new Set(Array.from(
  readFileSync(new URL('../sitemap.xml', import.meta.url), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g),
  ([, url]) => new URL(url).pathname
));
const sources = new Set(['Direct or unknown', 'Search', 'Social', 'Other sites', 'Internal']);
const kinds = new Set(['Message', 'Story comment', 'Update signup', 'Listing correction']);

// Only public, known paths and fixed labels may become database keys.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  if (process.env.VERCEL_ENV !== 'production' ||
      !['https://www.celltoself.com', 'https://celltoself.com'].includes(req.headers.origin) ||
      !req.headers['content-type']?.startsWith('application/json') ||
      /bot|spider|crawler|headless|preview|lighthouse/i.test(req.headers['user-agent'] || '')) {
    return res.status(403).end();
  }
  const { path, source, lead = null, updates = false } = req.body ?? {};
  if (!pages.has(path) || !sources.has(source) || typeof updates !== 'boolean' ||
      (lead !== null && (!kinds.has(lead) || path !== '/stay-connected/')) ||
      (updates && !lead)) return res.status(400).end();

  const { SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  const key = SUPABASE_SECRET_KEY || SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !key) return res.status(503).end();
  try {
    const result = await fetch(new URL('/rest/v1/rpc/count_desk_activity', SUPABASE_URL), {
      method: 'POST',
      headers: {
        apikey: key,
        ...(key.startsWith('sb_secret_') ? {} : { Authorization: `Bearer ${key}` }),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ page_path: path, source_group: source, lead_kind: lead, wants_updates: updates }),
      signal: AbortSignal.timeout(5000),
    });
    return res.status(result.ok ? 204 : 503).end();
  } catch {
    return res.status(503).end();
  }
}
