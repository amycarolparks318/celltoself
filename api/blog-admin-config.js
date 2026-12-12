export default function handler(_request, response) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  response.setHeader('Cache-Control', 'no-store');
  if (!url || !key?.startsWith('sb_publishable_')) {
    return response.status(503).json({ error: 'Writing desk configuration is unavailable.' });
  }
  return response.status(200).json({ url: url.replace(/\/$/, ''), key });
}
