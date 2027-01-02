import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { readPublishedPosts } from './published-posts.mjs';

const root = process.cwd();
const ignored = new Set(['.git', 'node_modules', 'content', 'scripts', 'sunrise', 'tmp', '.docx-render', '.codex-attachments']);
const htmlFiles = [];

async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (ignored.has(entry.name)) continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) await walk(full);
    else if (entry.name.endsWith('.html') && !/^google[\da-f]+\.html$/.test(entry.name)) htmlFiles.push(full);
  }
}

await walk(root);
const failures = [];
let linksChecked = 0;

for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8');
  const relative = path.relative(root, file) || 'index.html';
  if (!/name="robots"[^>]*noindex/i.test(html)) {
    const preview = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
    if (!preview || !html.includes('name="twitter:image" content="' + preview + '"')) {
      failures.push(relative + ': missing or inconsistent share image');
    } else {
      const image = new URL(preview);
      if (image.origin !== 'https://www.celltoself.com') failures.push(relative + ': unexpected preview host');
      await access(path.join(root, decodeURIComponent(image.pathname)));
    }
  }
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (duplicates.length) failures.push(`${relative}: duplicate IDs (${[...new Set(duplicates)].join(', ')})`);
  if (!html.includes('href="#main-content"') || !html.includes('id="main-content"')) failures.push(`${relative}: missing skip-link target`);
  if (!html.includes('aria-label="Main navigation"')) failures.push(`${relative}: missing global navigation`);
  if (!html.includes('class="site-footer"')) failures.push(`${relative}: missing global footer`);
  if (html.includes('Dispatch 001')) failures.push(`${relative}: obsolete Dispatch 001 remains`);

  for (const match of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const value = match[1];
    if (/^(?:https?:|mailto:|sms:|tel:|data:|#)/.test(value)) continue;
    linksChecked += 1;
    const clean = value.split(/[?#]/)[0];
    if (!clean) continue;
    let target = path.resolve(path.dirname(file), clean);
    if (clean.endsWith('/')) target = path.join(target, 'index.html');
    try { await access(target); } catch { failures.push(`${relative}: missing local target ${value}`); }
  }
}

const importedData = JSON.parse(await readFile(path.join(root, 'content', 'wordpress.json'), 'utf8'));
const localPosts = JSON.parse(await readFile(path.join(root, 'content', 'local-posts.json'), 'utf8'));
const publishedPosts = await readPublishedPosts(importedData.categories);
const posts = [...localPosts, ...importedData.posts, ...publishedPosts];
for (const post of posts) {
  const [year, month, day] = post.date.slice(0, 10).split('-');
  const route = `${year}/${month}/${day}/${post.slug}`;
  const html = await readFile(path.join(root, route, 'index.html'), 'utf8');
  if (!html.includes('<meta property="og:url" content="https://www.celltoself.com/' + route + '/">') ||
      !html.includes('<meta property="og:type" content="article">')) {
    failures.push(route + ': check the story sharing URL and article type');
  }
  for (const dimension of ['width', 'height']) {
    const size = html.match(new RegExp('property="og:image:' + dimension + '" content="([0-9]+)"'))?.[1];
    if (!(Number(size) > 0)) failures.push(route + ': missing preview image ' + dimension);
  }
  // A Writing Desk story can be published without a photo and use the default site card.
  if (!post.featuredImage && publishedPosts.includes(post)) continue;
  const mediaPath = post.featuredImage?.match(/\/wp-content\/uploads\/([^?]+)/)?.[1]
    ?.replace(/\.(?:webp|png|jpe?g)$/i, '.jpg');
  if (!mediaPath) {
    failures.push(`${route}: missing featured image for social sharing`);
    continue;
  }
  const imageUrl = `https://www.celltoself.com/assets/media/${mediaPath}`;
  if (!html.includes(`<meta property="og:image" content="${imageUrl}">`) ||
      !html.includes(`<meta property="og:image:secure_url" content="${imageUrl}">`) ||
      !html.includes(`<meta name="twitter:image" content="${imageUrl}">`)) {
    failures.push(`${route}: featured image is not used for link previews`);
  }
  try { await access(path.join(root, 'assets', 'media', mediaPath)); }
  catch { failures.push(`${route}: missing social image ${mediaPath}`); }
}
const expectedPages = 2 + 7 + importedData.categories.length + importedData.posts.length + localPosts.length + publishedPosts.length;
if (htmlFiles.length !== expectedPages) failures.push(`Expected ${expectedPages} HTML pages, found ${htmlFiles.length}`);

const storiesHtml = await readFile(path.join(root, 'stories', 'index.html'), 'utf8');
const sitemap = await readFile(path.join(root, 'sitemap.xml'), 'utf8');
const home = await readFile(path.join(root, 'index.html'), 'utf8');
const newestDate = posts.map(post => post.date.slice(0, 10)).sort().at(-1);
const latestPath = home.match(/<a class="latest-story" href="\.\/([^"]+)"/)?.[1];
if (!posts.some(post => post.date.startsWith(newestDate) &&
    latestPath === newestDate.replaceAll('-', '/') + '/' + post.slug + '/')) {
  failures.push('Homepage: latest link must lead to the newest story.');
}
const alias = 'category/dear-prison-pals/';
const letterCategory = await readFile(path.join(root, alias, 'index.html'), 'utf8');
if (sitemap.includes('/' + alias) || !letterCategory.includes('rel="canonical" href="https://www.celltoself.com/dear-prison-pals/"')) {
  failures.push('Dear Prison Pals: point search engines to the main letter archive.');
}

if (!sitemap.includes('<loc>https://www.celltoself.com/stories/</loc>') ||
    !storiesHtml.includes('rel="canonical" href="https://www.celltoself.com/stories/"') ||
    /name="robots"[^>]*noindex/i.test(storiesHtml)) failures.push('Stories: check crawlability and sitemap.');
for (const match of sitemap.matchAll(/<loc>https:\/\/www\.celltoself\.com\/(\d{4}\/[^<]+\/)<\/loc>/g)) {
  if (!storiesHtml.includes(`href="../${match[1]}"`)) failures.push(`Stories: missing link to ${match[1]}`);
}
const sunrise = await readFile(path.join(root, 'sunrise', 'index.html'), 'utf8');
if (!sunrise.includes('<title>Florida Reentry Resources for Women Leaving Prison | Cell to Sunrise</title>')) failures.push('Missing Sunrise search title.');
const guide = await readFile(path.join(root, 'florida-housing-after-prison', 'index.html'), 'utf8');
if (!sitemap.includes('/florida-housing-after-prison/</loc>') ||
    !home.includes('florida-housing-after-prison/') || !sunrise.includes('florida-housing-after-prison/') ||
    !guide.includes('href="../sunrise/#housing" data-housing-click="directory"') ||
    !guide.includes('href="../sunrise/#plan" data-housing-click="plan"') ||
    guide.includes('{{') || !sunrise.includes("page === 'plan'")) failures.push('Housing guide: check routes, links and tracking.');
const orderedCards = [...storiesHtml.matchAll(/data-reading-order="(\d+)"/g)].map((match) => Number(match[1])).sort((a, b) => a - b);
if (!storiesHtml.includes('data-filter="reading-order"')) failures.push('Stories page: missing Read in Order control');
const expectedOrderedStories = 25 + localPosts.length + publishedPosts.length;
if (orderedCards.length !== expectedOrderedStories || orderedCards.some((value, index) => value !== index)) {
  failures.push(`Stories page: expected a continuous ${expectedOrderedStories}-story reading order, found ${orderedCards.length}`);
}

if (failures.length) {
  console.error(`Site check failed with ${failures.length} issue(s):\n${failures.join('\n')}`);
  process.exit(1);
}
console.log(`Site check passed: ${htmlFiles.length} pages and ${linksChecked} local links/assets checked.`);
