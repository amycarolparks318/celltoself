import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { readPublishedPosts } from './published-posts.mjs';
import { timeSinceRelease } from '../admin/story-format.js';

const importedData = JSON.parse(await readFile('content/wordpress.json', 'utf8'));
const localPosts = JSON.parse(await readFile('content/local-posts.json', 'utf8'));
const publishedPosts = await readPublishedPosts(importedData.categories);
const data = { ...importedData, posts: [...publishedPosts, ...localPosts, ...importedData.posts] };
const siteOrigin = 'https://www.celltoself.com';
const defaultShareImage = `${siteOrigin}/assets/images/cell-to-self-amy-share.png`;
const defaultShareAlt = 'Amy beside the Cell to Self logo and the words “Life, Rewritten in Real Time.”';
const canonicalUrlFor = (route) => `${siteOrigin}/${route ? `${route}/` : ''}`;
const guideRoute = 'florida-housing-after-prison';
const sitemapRoutes = new Set(['', 'sunrise']);
// The old category URL remains available for bookmarks.
const canonicalRoute = route => route === 'category/dear-prison-pals' ? 'dear-prison-pals' : route;
// Keep Amy’s original headlines on the page. Describe the topic in search and sharing previews.
const storyPreviews = {
  'im-not-ready-to-write-this': {
    title: 'I&#8217;m Not Ready to Write This | Writing about life after prison',
    description: 'Amy wrestles with how much to tell in her first post after prison and what might happen if she lets go of the habits that helped her survive.',
  },
  'the-stuff-in-the-shower': {
    title: 'The Stuff in the Shower | Freedom in a halfway house',
    description: 'After prison, leaving toiletries in a shared bathroom changes what it means to feel at home. Amy tells the story of that small moment.',
  },
  'this-was-definitely-not-the-plan': {
    title: 'This Was Definitely Not the Plan | Losing my halfway house',
    description: 'Amy writes to friends in prison about getting kicked out of her halfway house and finding somewhere to stay while she keeps working on recovery.',
  },
  'one-month-out-and-apparently-employable': {
    title: 'Finding work one month after prison',
    description: 'One month out of prison, Amy gets a restaurant job offer and another in construction. Then she has to check “yes” for a felony on the hiring paperwork.',
    related: ['what-graduating-from-persevere-means-to-me', 'praying-they-see-me-before-they-see-google'],
  },
  'what-graduating-from-persevere-means-to-me': {
    title: 'Three job offers after prison with Persevere’s help',
    description: 'After losing her first job out of prison, Amy calls Persevere. She gets three job offers in three days and chooses a job on a construction project.',
    related: ['one-month-out-and-apparently-employable', 'the-future-i-was-afraid-to-invest-in'],
  },
  'praying-they-see-me-before-they-see-google': {
    title: 'When coworkers Google my name after prison',
    description: 'Amy likes her job and her coworkers trust her. What happens if they search her name and read a headline about her past before they hear her side?',
    related: ['me-according-to-google', 'one-month-out-and-apparently-employable'],
  },
  'me-according-to-google': {
    title: 'When my employer learned about my felony',
    description: 'Nobody asked about a felony in the interview. Then someone sent Amy’s story to her boss and HR. She writes about what happened at work afterward.',
    related: ['praying-they-see-me-before-they-see-google', 'what-graduating-from-persevere-means-to-me'],
  },
  'somehow-this-is-my-life-now': {
    title: 'My first 60-hour paycheck after prison',
    description: 'Amy’s first 60-hour paycheck puts a used car within reach. She writes about rides to work and becoming treasurer of her recovery house.',
    related: ['one-month-out-and-apparently-employable', 'the-keys-were-the-prize-for-the-prep'],
  },
  'taptopay': {
    title: 'Getting to my first probation appointment after prison',
    description: 'Two weeks after prison, Amy writes about a ride to probation that fell through, meeting her officer and figuring out how to use a debit card again.',
    related: ['what-the-hell-did-i-walk-into', 'nothing-exciting-to-report'],
  },
  'what-the-hell-did-i-walk-into': {
    title: 'A night out and the fear of violating probation',
    description: 'An awkward evening takes a turn when Amy realizes what a call to the police could mean for her probation. Even a ride to an appointment feels complicated.',
    related: ['taptopay', 'but-wait-theres-more'],
  },
  'but-wait-theres-more': {
    title: 'A call to my probation officer and a job offer',
    description: 'Amy writes to friends in prison about a call to her probation officer, a coding boot camp interview and a job offer that would take her on the road.',
    related: ['what-the-hell-did-i-walk-into', 'nothing-exciting-to-report'],
  },
  'look-what-god-did': {
    title: 'Taking a traveling job while on probation',
    description: 'Amy chooses between coding boot camp and a full-time job on the road. Her probation officer approves travel for work, with a pass to renew every 30 days.',
    related: ['nothing-exciting-to-report', 'what-graduating-from-persevere-means-to-me'],
  },
  'nothing-exciting-to-report': {
    title: 'Applying to transfer probation to another state',
    description: 'Amy signs the paperwork to transfer her probation out of state. Three people at work write letters in support while she waits to hear from her son.',
    related: ['look-what-god-did', 'a-little-busy-a-lot-blessed'],
  },
  'the-keys-were-the-prize-for-the-prep': {
    title: 'Giving my son my car after prison',
    description: 'Amy signs her car over to her son, and her sister picks it up. The sisters are close again, and Amy keeps praying about her relationship with her kids.',
    related: ['rainbows-butterflies-reality', 'a-little-busy-a-lot-blessed'],
  },
  'rainbows-butterflies-reality': {
    title: 'A Mother’s Day message from my son after prison',
    description: 'Amy and her sister are growing close again. On Mother’s Day, a message from her son reaches her through her sister while she waits for him to be ready to talk.',
    related: ['the-keys-were-the-prize-for-the-prep', 'a-little-busy-a-lot-blessed'],
  },
  'look-at-god-yall': {
    title: 'Talking to my oldest every day after prison',
    description: 'As Amy packs for Arkansas, she writes about talking to her oldest every day, helping her son fix his car and wishing her kids could see her new apartment.',
    related: ['rainbows-butterflies-reality', 'one-year-home-an-update-to-persevere'],
  },
  'a-little-busy-a-lot-blessed': {
    title: 'Texting my son again after prison',
    description: 'Amy and her oldest son are texting again. In a short letter to friends in prison, she shares what he said about the possibility of a phone call or a visit.',
    related: ['rainbows-butterflies-reality', 'look-at-me'],
  },
  'one-year-home-an-update-to-persevere': {
    title: 'One year after prison: work and family',
    description: 'A year after release, Amy writes to Persevere about building software, relaunching a business with her sister and hearing from both of her oldest kids.',
    related: ['look-at-god-yall', 'what-graduating-from-persevere-means-to-me'],
  },
  'the-future-i-was-afraid-to-invest-in': {
    title: 'Choosing coding classes in prison over work release',
    description: 'Amy looks back on choosing Persevere over a chance to save money before release, building software at work and slowly reconnecting with her children.',
    related: ['what-graduating-from-persevere-means-to-me', 'a-little-busy-a-lot-blessed'],
  },
  'look-at-me': {
    title: 'Christmas with my children back in my life',
    description: 'Amy can buy Christmas gifts for her kids without worrying about the bills. She also has news for friends in prison about where to see her interview.',
    related: ['a-little-busy-a-lot-blessed', 'one-year-home-an-update-to-persevere'],
  },
};
const reentryNotes = {
  'dear-prison-pals-im-building-something-new': 'Explore the planning tool and resource directory for women coming home from prison.',
  'one-month-out-and-apparently-employable': 'If you’re preparing to come home, find help with employment and other early reentry needs.',
  'taptopay': 'If you’re getting ready for release, use the reentry planning tool to organize what you’ll need when you come home.',
};
const categoryOrder = ['dear-prison-pals', 'after-the-headline', 'healing-in-real-time', 'ink-on-the-inside'];

const decode = (value = '') => value
  .replace(/&#8217;|&#x2019;/g, '’').replace(/&#8216;/g, '‘')
  .replace(/&#8220;/g, '“').replace(/&#8221;/g, '”')
  .replace(/&#8212;/g, '—').replace(/&#8211;/g, '–')
  .replace(/&#8230;/g, '…').replace(/&amp;/g, '&')
  .replace(/&nbsp;/g, ' ').replace(/&#(d+);/g, (_, n) => String.fromCodePoint(Number(n)));
const strip = (html = '') => decode(html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
const esc = (value = '') => decode(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dateParts = (date) => date.slice(0, 10).split('-');
const postRoute = (post) => `${dateParts(post.date).join('/')}/${post.slug}`;
const prefixFor = (route = '') => '../'.repeat(route.split('/').filter(Boolean).length) || './';
const formatDate = (date) => new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date.slice(0, 10)}T12:00:00Z`));
const category = (post) => post.categories[0] || { name: 'Stories', slug: 'stories' };
const writtenDates = {
  'taptopay': '2025-12-02',
  'one-month-out-and-apparently-employable': '2025-12-19',
  'dear-prison-pals-things-are-moving-fast': '2025-12-21',
  'dear-prison-pals-im-building-something-new': '2025-12-28',
  'praying-they-see-me-before-they-see-google': '2026-01-01',
  'what-graduating-from-persevere-means-to-me': '2026-01-04',
  'life-is-apparently-not-boring': '2026-01-08',
  'somehow-this-is-my-life-now': '2026-01-15',
  'what-the-hell-did-i-walk-into': '2026-01-17',
  'how-many-people-have-you-killed': '2026-01-20',
  'im-not-ready-to-write-this': '2026-01-21',
  'blessings-boundaries-and-bad-decisions': '2026-02-01',
  'this-was-definitely-not-the-plan': '2026-03-15',
  'but-wait-theres-more': '2026-03-28',
  'look-what-god-did': '2026-04-19',
  'the-keys-were-the-prize-for-the-prep': '2026-05-02',
  'rainbows-butterflies-reality': '2026-05-24',
  'look-at-god-yall': '2026-06-22',
};
const prisonWrittenSlugs = new Set(['a-contradiction-of-love', 'turn-tragedy-to-worth']);
const writtenTimelineOverrides = {
  'dear-prison-pals-im-building-something-new': '6 weeks out of prison',
  'the-hot-boss-dilemma': '6 weeks out of prison',
  'life-is-apparently-not-boring': '2 months out of prison',
  'what-graduating-from-persevere-means-to-me': '2 months out of prison',
  'praying-they-see-me-before-they-see-google': '2 months out of prison',
  'dear-me': '2 months out of prison',
  'me-according-to-google': '3 months out of prison',
  'the-day-i-walked-away': '6 months out of prison',
  'the-stuff-in-the-shower': 'Exactly 10 months out of prison',
  'here-in-the-waiting': 'Exactly 10 months out of prison',
};

function writtenTimelineLabel(post) {
  if (prisonWrittenSlugs.has(post.slug)) return 'Written in prison';
  if (writtenTimelineOverrides[post.slug]) return writtenTimelineOverrides[post.slug];
  const date = writtenDates[post.slug] || post.date.slice(0, 10);
  return timeSinceRelease(date);
}

function writtenTimeline(post) {
  if (prisonWrittenSlugs.has(post.slug)) return '<span class="written-timeline">Written in prison</span>';
  const date = writtenDates[post.slug] || post.date.slice(0, 10);
  const label = writtenTimelineLabel(post);
  if (writtenTimelineOverrides[post.slug] && !writtenDates[post.slug]) return `<span class="written-timeline">${label}</span>`;
  return `<time class="written-timeline" datetime="${date}" title="Written ${formatDate(date)}">${label}</time>`;
}

const postsByRoute = new Map(data.posts.map((post) => [postRoute(post), post]));
const readNextRoute = (post) => post.content.match(/href="https:\/\/celltoself\.com\/(\d{4}\/\d{2}\/\d{2}\/[^"/]+)\/"[^>]*>READ NEXT/i)?.[1];
const readingOrder = [];
const visitedRoutes = new Set();
let orderedPost = [...data.posts].sort((a, b) => a.date.localeCompare(b.date))[0];
while (orderedPost && !visitedRoutes.has(postRoute(orderedPost))) {
  const route = postRoute(orderedPost);
  readingOrder.push(orderedPost);
  visitedRoutes.add(route);
  orderedPost = postsByRoute.get(readNextRoute(orderedPost));
}
for (const slug of ['hey-thats-mine', 'sometimes-home-was-hayley', 'nothing-exciting-to-report', 'the-stuff-in-the-shower', 'here-in-the-waiting', 'you-get-to-decide', 'the-other-side-of-a-second-chance', 'a-little-busy-a-lot-blessed', 'one-year-home-an-update-to-persevere', 'the-future-i-was-afraid-to-invest-in', 'a-bowl-a-plate-and-a-brand-new-wardrobe']) {
  const post = data.posts.find((item) => item.slug === slug);
  if (post && !visitedRoutes.has(postRoute(post))) {
    readingOrder.push(post);
    visitedRoutes.add(postRoute(post));
  }
}
readingOrder.push(...publishedPosts.slice().reverse());
// Keep new letters in date order alongside the manually ordered archive.
for (const post of localPosts) {
  if (visitedRoutes.has(postRoute(post))) continue;
  const next = readingOrder.findIndex(item => item.date > post.date);
  readingOrder.splice(next < 0 ? readingOrder.length : next, 0, post);
}
const readingOrderIndex = new Map(readingOrder.map((post, index) => [postRoute(post), index]));

function cleanArticle(html, prefix = '../') {
  return html
    .replace(/<img\b[^>]*src="https:\/\/[^"]*fonts\.gstatic\.com[^"]*"[^>]*alt="([^"]+)"[^>]*>/gi, '$1')
    .replace(/<div class="wp-block-buttons[\s\S]*$/i, '')
    .replace(/\s(?:srcset|sizes|data-[\w-]+)="[^"]*"/g, '')
    .replace(/https:\/\/(?:i0\.wp\.com\/)?celltoself\.com\/wp-content\/uploads\/([^"'<\s?]+)(?:\?[^"'<\s]*)?/gi, (_, mediaPath) => `${prefix}assets/media/${preferredMediaPath(mediaPath)}`)
    .replace(/href="https:\/\/celltoself\.com\//g, `href="${prefix}`)
    .replace(/<a\b[^>]*>[\s\S]*?<\/a>|<img\b[^>]*>/gi, (tag) => {
      const src = tag.startsWith('<img') && tag.match(/\ssrc="([^"]+)"/i)?.[1];
      return src ? linkStoryImage(src, tag) : tag;
    });
}

function linkStoryImage(src, image) {
  // Notebook scans keep the original resolution when opened.
  if (src.includes('/second-chance-') && src.endsWith('.webp')) {
    const base = src.slice(0, -5);
    const original = ['.png', '.jpg'].map(ext => base + ext)
      .find(file => existsSync(file.replace(/^(?:\.\.\/)+/, '')));
    if (original) src = original;
  }
  return `<a class="story-image-link" href="${src}" target="_blank" rel="noopener" aria-label="Open full-size image in a new tab" title="Open full-size image">${image}</a>`;
}

function shareStory(post, route) {
  const url = `https://www.celltoself.com/${route}/`;
  const encodedUrl = encodeURIComponent(url);
  const title = encodeURIComponent(decode(post.title));
  return `<section class="story-share" aria-label="Share this story">
    <h2>Share this story</h2>
    <div class="story-share-actions">
      <a data-share-text href="sms:?body=${encodedUrl}">Text</a>
      <a href="mailto:?subject=${esc(title)}&amp;body=${encodedUrl}">Email</a>
      <a href="https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}" target="_blank" rel="noopener noreferrer">Facebook</a>
      <button type="button" data-share-more hidden>More options</button>
      <button type="button" data-share-copy hidden>Copy link</button>
    </div>
    <p data-share-status role="status"></p>
  </section>`;
}

function preferredMediaPath(mediaPath) {
  const webpPath = mediaPath.replace(/\.(?:png|jpe?g)$/i, '.webp');
  return existsSync(path.join('assets', 'media', webpPath)) ? webpPath : mediaPath;
}

function localMediaUrl(url, prefix) {
  if (!url) return '';
  const match = url.match(/^https:\/\/(?:i0\.wp\.com\/)?celltoself\.com\/wp-content\/uploads\/([^?]+)(?:\?.*)?$/i);
  return match ? `${prefix}assets/media/${preferredMediaPath(match[1])}` : url;
}

function header(prefix, active = '') {
  const links = [
    ['home', 'Home', `${prefix}index.html`],
    ['start', 'Start Here', `${prefix}start-here/`],
    ['stories', 'Stories', `${prefix}stories/`],
    ['pals', 'Dear Prison Pals', `${prefix}dear-prison-pals/`],
    ['reentry', 'Reentry', `${prefix}sunrise/`],
    ['about', 'About Amy', `${prefix}about/`],
    ['connect', 'Stay Connected', `${prefix}stay-connected/`],
  ];
  return `<a class="skip-link" href="#main-content">Skip to content</a>
  <header class="site-header global-header">
    <a class="wordmark" href="${prefix}index.html" aria-label="Cell to Self home"><img class="horizontal-logo" src="${prefix}assets/images/cell-to-self-horizontal-logo.webp" alt="Cell to Self — Life, Rewritten in Real Time"></a>
    <button class="menu-toggle" type="button" aria-label="Open navigation menu" aria-expanded="false" aria-controls="site-nav"><span></span><span></span><span></span><b>Menu</b></button>
    <nav id="site-nav" aria-label="Main navigation">${links.map(([key, label, href]) => `<a href="${href}"${key === active ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
  </header>`;
}

function footer(prefix) {
  return `<footer class="site-footer">
    <div class="footer-brand"><img class="footer-logo" src="${prefix}assets/images/cell-to-self-horizontal-logo.webp" alt="Cell to Self"><p>Real life after prison, written in real time—without polish or pretending.</p></div>
    <nav aria-label="Footer navigation"><a href="${prefix}index.html">Home</a><a href="${prefix}start-here/">Start Here</a><a href="${prefix}stories/">Stories</a><a href="${prefix}dear-prison-pals/">Dear Prison Pals</a><a href="${prefix}sunrise/">Reentry</a><a href="${prefix}about/">About Amy</a></nav>
    <div class="footer-connect"><strong>Stay connected</strong><a href="${prefix}stay-connected/">Contact Amy</a></div>
    <div class="footer-legal"><span>© ${new Date().getFullYear()} Cell to Self</span><a href="${prefix}privacy/">Privacy</a><a href="#top">Back to Top</a></div>
  </footer>`;
}

// Read the social file itself. The on-page WebP and archive thumbnail may be smaller.
const shareImages = new Map();
function shareImageInfo(url) {
  if (shareImages.has(url)) return shareImages.get(url);
  const { origin, pathname } = new URL(url);
  if (origin !== siteOrigin || !pathname.startsWith('/assets/')) throw new Error('Expected local share image: ' + url);
  const bytes = readFileSync(path.join('assets', decodeURIComponent(pathname.slice('/assets/'.length))));
  const info = imageHeader(bytes);
  if (!info?.width || !info.height) throw new Error('Invalid share image: ' + url);
  shareImages.set(url, info);
  return info;
}

function imageHeader(bytes) {
  if (bytes.readUInt32BE(0) === 0x89504e47 && bytes.toString('ascii', 12, 16) === 'IHDR') {
    return { type: 'image/png', width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (bytes.readUInt16BE(0) !== 0xffd8) return;
  // JPEG dimensions are in the start-of-frame segment, after variable-length metadata.
  let offset = 2;
  while (offset + 8 < bytes.length && bytes[offset] === 0xff) {
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xda || marker === 0xd9) break;
    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length > bytes.length) break;
    if ([0xc0, 0xc1, 0xc2].includes(marker) && length >= 8) {
      return { type: 'image/jpeg', width: bytes.readUInt16BE(offset + 5), height: bytes.readUInt16BE(offset + 3) };
    }
    offset += length;
  }
}

function layout({ route = '', title, description, active, body, socialImage, socialImageAlt }) {
  const prefix = prefixFor(route);
  const pageTitle = `${title} — Cell to Self`;
  const canonicalUrl = canonicalUrlFor(canonicalRoute(route));
  const isArticle = /^\d{4}\//.test(route);
  socialImage ||= defaultShareImage;
  socialImageAlt ||= defaultShareAlt;
  const { width, height, type } = shareImageInfo(socialImage);
  const socialTags = `<meta property="og:title" content="${esc(pageTitle)}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="${isArticle ? 'article' : 'website'}"><meta property="og:url" content="${esc(canonicalUrl)}"><meta property="og:site_name" content="Cell to Self"><meta property="og:image" content="${esc(socialImage)}"><meta property="og:image:secure_url" content="${esc(socialImage)}"><meta property="og:image:alt" content="${esc(socialImageAlt)}"><meta property="og:image:type" content="${type}"><meta property="og:image:width" content="${width}"><meta property="og:image:height" content="${height}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(pageTitle)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${esc(socialImage)}"><meta name="twitter:image:alt" content="${esc(socialImageAlt)}">`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${esc(description)}"><meta name="theme-color" content="#11100e"><link rel="canonical" href="${esc(canonicalUrl)}">${socialTags}<link rel="icon" type="image/png" href="${prefix}assets/images/amy-favicon.png"><title>${esc(pageTitle)}</title><link rel="stylesheet" href="${prefix}styles.css?v=20261226-2${route === guideRoute ? "-housing" : ""}"></head><body id="top">${header(prefix, active)}<main id="main-content">${body}</main>${footer(prefix)}<script src="${prefix}main.js?v=20261226-2"></script><script defer src="${prefix}analytics.js"></script></body></html>`;
}

function archiveImage(post, prefix) {
  const image = localMediaUrl(post.featuredImage, prefix);
  if (!image.startsWith(prefix + 'assets/media/')) return image;
  const small = image.replace(/\.[a-z]+$/i, '.card.webp');
  return existsSync(small.slice(prefix.length)) ? small : image;
}

function storyCard(post, prefix, index = 0, hidden = false) {
  const cat = category(post);
  const graphic = post.featuredImage && (['look-at-me', 'happy-new-year', 'maybe-even-successful'].includes(post.slug) || /\.png(?:\?|$)/i.test(post.featuredImage));
  const summary = strip(post.excerpt || post.content);
  const description = post.excerpt && summary.length <= 180 ? summary : summary.slice(0, 180).replace(/\s+\S*$/, '') + '…';
  const orderIndex = readingOrderIndex.get(postRoute(post));
  return `<article class="archive-card${hidden ? ' is-older-story' : ''}" data-category="${cat.slug}" data-categories="${post.categories.map(({ slug }) => esc(slug)).join(' ')}" data-default-order="${index}" data-reading-order="${orderIndex ?? ''}"${hidden ? ' hidden' : ''}>
    ${post.featuredImage ? `<a class="archive-card-image${graphic ? ' archive-card-image--graphic' : ''}" href="${prefix}${postRoute(post)}/" aria-label="Read ${esc(post.title)}"><img src="${archiveImage(post, prefix)}" alt="" loading="lazy"></a>` : `<div class="card-number" aria-hidden="true">${String(index + 1).padStart(2, '0')}</div>`}
    <div class="archive-card-copy"><p class="story-meta"><span>${esc(cat.name)}</span>${writtenTimeline(post)}</p><h2><a href="${prefix}${postRoute(post)}/">${esc(post.title)}</a></h2><p>${esc(description)}</p><a class="text-link" href="${prefix}${postRoute(post)}/">Read Story</a></div>
  </article>`;
}

async function save(route, html) {
  sitemapRoutes.add(canonicalRoute(route));
  const directory = route ? path.join(route) : '.';
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, 'index.html'), html, 'utf8');
}

const storiesBody = `<section class="page-hero page-hero--stories"><p class="eyebrow">The complete archive</p><h1>Stories,<br><em>still unfolding.</em></h1><p>Browse real life after prison as it happens—messy, funny, painful, hopeful, and free.</p></section>
<section class="archive-section" aria-labelledby="all-stories"><div class="archive-toolbar"><div><h2 id="all-stories">All Stories</h2><p class="archive-mode-note" data-archive-note>Newest stories first. Read in Order follows the connected series.</p></div><div class="filters" role="group" aria-label="Filter and order stories"><button class="is-active" data-filter="all" aria-pressed="true">All</button>${data.categories.map((cat) => `<button data-filter="${cat.slug}" aria-pressed="false">${esc(cat.name)}</button>`).join('')}<button class="reading-order-button" data-filter="reading-order" aria-pressed="false">Read in Order</button></div></div><div class="archive-grid">${data.posts.map((post, index) => storyCard(post, '../', index)).join('')}</div><p class="no-results" hidden>No stories are in this category yet.</p></section>`;
await save('stories', layout({ route: 'stories', title: 'Stories About Life After Prison', description: 'Read Amy Parks’s stories about life after prison, including reentry, work, identity, healing, letters to friends still inside, and poems written in prison.', active: 'stories', body: storiesBody }));

// Update the home link from published content on each build, including scheduled posts.
const latest = data.posts.reduce((current, post) =>
  post.date.slice(0, 10) > current.date.slice(0, 10) ? post : current);
const homepage = await readFile('index.html', 'utf8');
const latestLink =
  `<a class="latest-story" href="./${postRoute(latest)}/"><span>Latest story</span><strong>${esc(latest.title)}</strong><span aria-hidden="true">→</span></a>`;
const latestSlot = /<!-- latest-story -->[\s\S]*?<!-- end-latest -->/;
if (!latestSlot.test(homepage)) throw new Error('Missing homepage story slot');
await writeFile('index.html', homepage.replace(latestSlot, () => `<!-- latest-story -->${latestLink}<!-- end-latest -->`));

const pals = data.posts.filter((post) => post.categories.some(cat => cat.slug === 'dear-prison-pals'));
const palsBody = `<section class="page-hero page-hero--pals"><p class="eyebrow">Letters to the women still inside</p><h1>Dear Prison<br><em>Pals,</em></h1><p>Actual letters about debit cards, probation, men, meetings, peanut butter Snickers, work, God, and everything freedom forgot to explain.</p></section><section class="archive-section"><div class="archive-toolbar"><div><p class="eyebrow">Every installment</p><h2>The letter archive</h2></div><p>${pals.length} letters and counting.</p></div><div class="archive-grid">${pals.map((post, index) => storyCard(post, '../', index, index >= 8)).join('')}</div>${pals.length > 8 ? '<button class="button-link load-more" type="button" data-load-more>Load Older Letters</button>' : ''}</section>`;
await save('dear-prison-pals', layout({ route: 'dear-prison-pals', title: 'Dear Prison Pals', description: 'Letters from freedom to friends still inside.', active: 'pals', body: palsBody }));

for (const cat of data.categories) {
  const posts = data.posts.filter((post) => post.categories.some(({ slug }) => slug === cat.slug));
  const body = `<section class="page-hero"><p class="eyebrow">Story category</p><h1>${esc(cat.name)}</h1><p>${esc(strip(cat.description) || `${posts.length} stories from this chapter of Cell to Self.`)}</p></section><section class="archive-section"><div class="archive-grid">${posts.map((post, index) => storyCard(post, '../../', index)).join('')}</div></section>`;
  await save(`category/${cat.slug}`, layout({ route: `category/${cat.slug}`, title: cat.name, description: strip(cat.description) || `Read ${cat.name} stories.`, active: cat.slug === 'dear-prison-pals' ? 'pals' : 'stories', body }));
}

const guideLink = prefix => `<p><a href="${prefix}${guideRoute}/">Find housing after prison in Florida</a> by county, with phone numbers and questions to ask before release.</p>`;
const housingStories = new Set([
  'what-the-hell-did-i-walk-into', 'taptopay', 'one-month-out-and-apparently-employable', 'somehow-this-is-my-life-now',
  'this-was-definitely-not-the-plan', 'the-stuff-in-the-shower', 'nothing-exciting-to-report',
  'one-year-home-an-update-to-persevere', 'dear-prison-pals-im-building-something-new',
]);
function storyBySlug(slug) {
  const post = data.posts.find(item => item.slug === slug);
  if (!post) throw new Error('Missing linked story: ' + slug);
  return post;
}

function relatedStories(post, prefix) {
  const related = storyPreviews[post.slug]?.related;
  if (!related) return '';
  const links = related.map(slug => {
    const target = storyBySlug(slug);
    return `<li><a href="${prefix}${postRoute(target)}/">${esc(storyPreviews[slug]?.title || strip(target.title))}</a></li>`;
  });
  return `<nav class="article-content" aria-label="Related stories"><h3>Related stories</h3><ul>${links.join('')}</ul></nav>`;
}

function guideStory(slug) {
  return '../' + postRoute(storyBySlug(slug)) + '/';
}
const guide = (await readFile('content/florida-housing.html', 'utf8'))
  .replace('{{shower}}', guideStory('the-stuff-in-the-shower'))
  .replace('{{plan}}', guideStory('this-was-definitely-not-the-plan'));
await save(guideRoute, layout({
  route: guideRoute, title: 'Florida Housing After Prison for Women',
  description: 'Find Florida housing for women leaving prison. Call local programs, check costs and eligibility, find emergency shelter contacts and plan your first night home.',
  active: 'reentry', body: guide,
}));

const startBody = `<section class="start-here-hero"><div class="start-here-intro"><p class="eyebrow">Start Here</p><h1>If you’re new here,<br><em>welcome.</em></h1><p><strong>I’m glad you found this place.</strong></p><a class="button-link" href="../2025/12/31/taptopay/">First Blog</a></div><figure class="printed-photo start-here-polaroid"><img src="../assets/images/about/amy-collage-soft.webp" alt="Amy smiling with naturally curly hair" width="959" height="1000"><figcaption>Start right here.</figcaption></figure></section><article class="start-here-page"><section class="start-here-story"><p>Cell to Self is not a comeback story. It’s real life after prison, written in real time. There’s no polish, no pretending, and no neatly wrapped ending. Just the messy work of becoming yourself again.</p><p>You won’t find a single, complete explanation of my past here. Instead, you’ll find pieces of it — moments, memories, letters, poems, and reflections — shared as they surface and make sense. This space isn’t about rewriting history. It’s about telling the truth as it unfolds.</p></section><section class="start-here-categories"><p class="eyebrow">Find your way in</p><h2>How this space works</h2><p>I write in a few different ways, depending on where I’m at that day.</p><div class="start-category-list"><a href="../dear-prison-pals/"><strong>Dear Prison Pals</strong><em>Letters I’d send anyway.</em><span>These are letters and updates I send to friends still in prison — honest, sometimes funny, sometimes heavy, always real.</span></a><a href="../category/ink-on-the-inside/"><strong>Ink on the Inside</strong><em>Poems written when words were the only way out.</em><span>These poems were written in prison, without knowing who would ever read them. They aren’t polished for performance. They’re preserved as they were.</span></a><a href="../category/after-the-headline/"><strong>After the Headline</strong><em>Writing away imposter syndrome.</em><span>This is where I write about identity, work, fear, and living under a story I didn’t get to tell, while choosing to become more than what people think they know.</span></a><a href="../category/healing-in-real-time/"><strong>Healing in Real Time</strong><em>Working through what still hurts.</em><span>This is where I write about healing as it unfolds. Untangling trauma, working the steps, learning to forgive, and letting go in real time.</span></a></div></section><section class="start-here-close"><p>You don’t have to read everything in order. You don’t have to agree with me. You just have to be willing to read honestly.</p><p class="start-here-statement"><strong>This isn’t a blueprint. It’s just my story unfolding in honesty, humor, and hope.</strong></p>${guideLink('../')}<p>Still not sure where to start?</p><a class="button-link" href="../2025/12/31/taptopay/">Start Here</a></section></article>`;
await save('start-here', layout({ route: 'start-here', title: 'Start Here', description: 'Meet Amy and learn how to begin reading Cell to Self.', active: 'start', body: startBody }));

const aboutBody = await readFile('content/about.html', 'utf8');
await save('about', layout({ route: 'about', title: 'About Amy', description: 'Meet Amy Parks, the writer behind Cell to Self, a first-person account of coming home from prison and rebuilding a life in real time.', active: 'about', body: aboutBody }));

const connectBody = `<section class="page-hero"><p class="eyebrow">Keep reading</p><h1>Stay<br><em>connected.</em></h1><p>Send a note or ask Amy to add you to her email list.</p></section><section class="connection-page contact-layout"><div><p class="eyebrow">Contact Amy</p><h2>Say hello.</h2><p>Questions, stories, speaking inquiries, support, or just a note from one human figuring it out to another.</p><p class="form-success" data-form-success hidden role="status" tabindex="-1">Thank you! Your message is on its way to Amy. <a href="./">Send another note</a></p><form id="contact-form" class="contact-form" data-contact-form action="https://formsubmit.co/amycarolparks318@gmail.com" method="post"><input type="hidden" name="_subject" value="New Cell to Self website message"><input type="hidden" name="_template" value="table"><input type="hidden" name="_next" value="https://www.celltoself.com/stay-connected/?sent=1"><input class="form-honeypot" type="text" name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true"><label for="contact-name">Name</label><input id="contact-name" name="name" type="text" autocomplete="name"><label for="contact-phone">Phone number <span>(optional)</span></label><input id="contact-phone" name="phone" type="tel" autocomplete="tel"><label for="contact-email">Email <span>(required)</span></label><input id="contact-email" name="email" type="email" autocomplete="email" required><label for="contact-message">Message</label><textarea id="contact-message" name="message" rows="7" required></textarea><label class="checkbox-label" for="contact-subscribe"><input id="contact-subscribe" name="subscribe" type="checkbox" value="Yes"><span>Yes, please add me to Amy’s email list for new posts.</span></label><button class="button-link" type="submit">Send Message</button></form></div><aside class="connection-options"><a class="text-link" href="../stories/">Explore All Stories</a></aside></section>`;
const finishedConnectBody = connectBody.replace('<h2>Find Cell to Self</h2>', '');
await save('stay-connected', layout({ route: 'stay-connected', title: 'Stay Connected', description: 'Ways to stay connected with Cell to Self.', active: 'connect', body: finishedConnectBody }));

const privacyBody = `<section class="page-hero"><p class="eyebrow">Site information</p><h1>Privacy</h1><p>How Cell to Self counts visits and handles messages.</p></section><section class="connection-page"><p>This site uses <a href="https://vercel.com/docs/analytics/privacy-policy">Vercel Web Analytics</a> to measure page views and traffic sources without analytics cookies. The analytics script removes query strings and fragments from page URLs before sending page views.</p><p>Our private dashboard keeps daily counts by page, source category, housing guide clicks, form type and email update request. It excludes names, contact details, message text and reentry questionnaire answers.</p><p>FormSubmit forwards contact entries to Amy by email. For up to 30 minutes, this tab can remember the type of form you submitted, whether you requested updates and the submission time so the site can count your return to the thank-you page.</p></section>`;
await save('privacy', layout({ route: 'privacy', title: 'Privacy', description: 'Privacy information for Cell to Self.', active: '', body: privacyBody }));

for (let index = 0; index < data.posts.length; index += 1) {
  const post = data.posts[index];
  const route = postRoute(post);
  const orderedIndex = readingOrderIndex.get(route);
  const previous = orderedIndex === undefined ? data.posts[index + 1] : readingOrder[orderedIndex - 1];
  const next = orderedIndex === undefined ? data.posts[index - 1] : readingOrder[orderedIndex + 1];
  const prefix = prefixFor(route);
  const cat = category(post);
  const storyClasses = ['story-page'];
  if (post.slug === 'maybe-even-successful') storyClasses.push('story-page--journal');
  if (post.slug === 'the-other-side-of-a-second-chance') storyClasses.push('story-page--the-other-side-of-a-second-chance');
  if (post.slug === 'one-year-home-an-update-to-persevere') storyClasses.push('story-page--one-year-home');
  const reentryNote = reentryNotes[post.slug];
  const reentryLink = reentryNote
    ? `<p>${esc(reentryNote)} <a href="${prefix}sunrise/">Explore Cell to Sunrise reentry resources</a>.</p>`
    : '';
  const commentUrl = `${prefix}stay-connected/?post=${encodeURIComponent(strip(post.title))}#contact-form`;
  const archiveLink = `<a class="button-link" href="${prefix}stories/">Explore All Stories</a>`;
  const archiveActions = post.slug === 'happy-new-year'
    ? `<div class="archive-actions"><a class="button-link" href="${prefix}${postRoute(readingOrder[0])}/">Start from the beginning</a>${archiveLink}</div>`
    : archiveLink;
  const body = `<article class="${storyClasses.join(' ')}"><header class="article-header"><a class="back-link" href="${prefix}stories/">Back to Stories</a><p class="story-meta"><a href="${prefix}${canonicalRoute(`category/${cat.slug}`)}/">${esc(cat.name)}</a>${writtenTimeline(post)}</p><h1>${esc(post.title)}</h1>${post.featuredImage && !post.hideFeaturedImage ? linkStoryImage(localMediaUrl(post.featuredImage, prefix), `<img class="article-featured" src="${localMediaUrl(post.featuredImage, prefix)}" alt="${esc(post.featuredImageAlt || decode(post.title))}">`) : ''}</header><div class="article-content">${writtenTimelineOverrides[post.slug] ? `<p class="story-timeline-intro">${writtenTimelineLabel(post)}</p>` : ''}${cleanArticle(post.content, prefix)}${reentryLink}${housingStories.has(post.slug) ? guideLink(prefix) : ''}</div>${relatedStories(post, prefix)}<nav class="story-pagination" aria-label="Story navigation">${previous ? `<a href="${prefix}${postRoute(previous)}/"><span>Previous Story</span><strong>${esc(previous.title)}</strong></a>` : '<span></span>'}${next ? `<a href="${prefix}${postRoute(next)}/"><span>Next Story</span><strong>${esc(next.title)}</strong></a>` : '<span></span>'}</nav>${shareStory(post, route)}<aside class="article-response" aria-label="Respond to this story"><p>Have a thought about this story?</p><a class="button-link article-comment-button" href="${commentUrl}">Send Amy a quick comment</a><a class="button-link article-updates-button" href="${prefix}stay-connected/?subscribe=1#contact-form">Request email updates</a><small>Your comment goes privately to Amy.</small></aside><section class="article-subscribe"><p class="eyebrow">The story is still unfolding</p><h2>Stay connected.</h2><p>Ask Amy for email updates above, or catch up on past stories.</p>${archiveActions}</section></article>`;
  const socialImage = post.featuredImage
    ? new URL(localMediaUrl(post.featuredImage, '').replace(/\.(?:webp|png)$/i, '.jpg'), siteOrigin).href
    : undefined;
  const preview = storyPreviews[post.slug];
  const title = preview?.title || strip(post.title);
  const description = preview?.description || strip(post.excerpt || post.content).slice(0, 155);
  await save(route, layout({ route, title, description, active: 'stories', body, socialImage, socialImageAlt: socialImage ? (post.featuredImageAlt || strip(post.title)) : defaultShareAlt }));
}

const sitemapEntries = [...sitemapRoutes].sort()
  .map((route) => `  <url><loc>${esc(canonicalUrlFor(route))}</loc></url>`);
await writeFile('sitemap.xml', [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...sitemapEntries,
  '</urlset>',
  '',
].join('\n'));
await writeFile('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${siteOrigin}/sitemap.xml\n`);

console.log(`Built ${data.posts.length} story pages, ${data.categories.length} category pages, and 7 core pages.`);
