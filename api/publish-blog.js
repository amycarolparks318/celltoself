const series = new Set(['dear-prison-pals', 'after-the-headline', 'healing-in-real-time', 'ink-on-the-inside']);
const repository = 'https://api.github.com/repos/amycarolparks318/celltoself/contents/content/published';

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'POST') return response.status(405).json({ error: 'Use POST.' });
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') {
    return response.status(403).json({ error: 'Publish from the live Writing Desk.' });
  }
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) return response.status(401).json({ error: 'Sign in first.' });
  const { id, categories, image } = request.body ?? {};
  if (image !== undefined && (typeof image?.data !== 'string' || image.data.length > 850000 ||
      !/^\/9j\/[a-zA-Z0-9+/]*={0,2}$/.test(image.data) || !Buffer.from(image.data, 'base64').subarray(-2).equals(Buffer.from([255, 217])) ||
      typeof image.alt !== 'string' || image.alt.length > 250)) {
    return response.status(400).json({ error: 'Choose a smaller, valid JPEG picture and try again.' });
  }
  if (typeof id !== 'string' || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id) ||
      !Array.isArray(categories) || !categories.length || !categories.every((category) => series.has(category))) {
    return response.status(400).json({ error: 'Save a draft and choose at least one series.' });
  }
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, BLOG_GITHUB_TOKEN } = process.env;
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !BLOG_GITHUB_TOKEN) {
    return response.status(503).json({ error: 'Publishing is waiting for its GitHub connection.' });
  }
  try {
    const draftResponse = await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/blog_workspace?id=eq.${id}&select=title,body,kind`, {
      headers: { authorization, apikey: SUPABASE_PUBLISHABLE_KEY },
    });
    if (!draftResponse.ok) return response.status(401).json({ error: 'Sign in again to publish.' });
    const [draft] = await draftResponse.json();
    if (!draft) return response.status(403).json({ error: 'This draft is unavailable to your account.' });
    if (draft.kind !== 'draft' || !draft.body.trim() || draft.body.length > 250000) {
      return response.status(400).json({ error: 'Choose Draft and enter between 1 and 250,000 characters.' });
    }

    const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Chicago' }).format(new Date());
    const titleSlug = draft.title.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 65).replace(/-$/, '');
    const slug = `${titleSlug || 'story'}-${id}`;
    const story = { date, slug, title: draft.title, body: draft.body, categories: [...new Set(categories)], image };
    const headers = { Authorization: `Bearer ${BLOG_GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
    const result = await fetch(`${repository}/${id}.json`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        branch: 'main',
        message: 'Publish a story from the Writing Desk',
        content: Buffer.from(JSON.stringify(story, null, 2) + '\n').toString('base64'),
      }),
    });
    if (result.status === 409 || result.status === 422) {
      const existing = await fetch(`${repository}/${id}.json?ref=main`, { headers });
      if (existing.ok) return response.status(409).json({ error: 'This draft has already been submitted for publication.' });
    }
    if (!result.ok) return response.status(502).json({ error: 'GitHub could not accept the story. Your private draft is saved.' });
    return response.status(201).json({ url: `/${date.replaceAll('-', '/')}/${slug}/` });
  } catch {
    return response.status(502).json({ error: 'Publishing could not be confirmed. Your private draft is saved.' });
  }
}
