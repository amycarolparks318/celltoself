const toggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('#site-nav');

toggle?.addEventListener('click', () => {
  const open = toggle.getAttribute('aria-expanded') === 'true';
  toggle.setAttribute('aria-expanded', String(!open));
  toggle.setAttribute('aria-label', open ? 'Open navigation menu' : 'Close navigation menu');
  const label = toggle.querySelector('b');
  if (label) label.textContent = open ? 'Menu' : 'Close';
  nav.classList.toggle('open', !open);
});

nav?.addEventListener('click', (event) => {
  if (!event.target.closest('a')) return;
  nav.classList.remove('open');
  toggle?.setAttribute('aria-expanded', 'false');
  toggle?.setAttribute('aria-label', 'Open navigation menu');
  const label = toggle?.querySelector('b');
  if (label) label.textContent = 'Menu';
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !nav?.classList.contains('open')) return;
  nav.classList.remove('open');
  toggle?.setAttribute('aria-expanded', 'false');
  toggle?.setAttribute('aria-label', 'Open navigation menu');
  const label = toggle?.querySelector('b');
  if (label) label.textContent = 'Menu';
  toggle?.focus();
});

const filterButtons = [...document.querySelectorAll('[data-filter]')];
const archiveCards = [...document.querySelectorAll('.archive-card[data-category]')];
const noResults = document.querySelector('.no-results');
const archiveGrid = document.querySelector('.archive-grid');
const archiveNote = document.querySelector('[data-archive-note]');

filterButtons.forEach((button) => button.addEventListener('click', () => {
  const filter = button.dataset.filter;
  filterButtons.forEach((item) => {
    const active = item === button;
    item.classList.toggle('is-active', active);
    item.setAttribute('aria-pressed', String(active));
  });
  const readingInOrder = filter === 'reading-order';
  const sortedCards = [...archiveCards].sort((a, b) => {
    const aOrder = Number(readingInOrder ? a.dataset.readingOrder : a.dataset.defaultOrder);
    const bOrder = Number(readingInOrder ? b.dataset.readingOrder : b.dataset.defaultOrder);
    return aOrder - bOrder;
  });
  sortedCards.forEach((card) => archiveGrid?.append(card));
  let visible = 0;
  archiveCards.forEach((card) => {
    const categories = (card.dataset.categories || card.dataset.category).split(' ');
    const show = filter === 'all' || (readingInOrder ? card.dataset.readingOrder !== '' : categories.includes(filter));
    card.hidden = !show;
    if (show) visible += 1;
  });
  if (archiveNote) archiveNote.textContent = readingInOrder
    ? `${visible} connected stories, beginning with the first post.`
    : filter === 'all' ? 'Newest stories first.' : `${visible} stories in this category.`;
  if (noResults) noResults.hidden = visible > 0;
}));

document.querySelector('[data-load-more]')?.addEventListener('click', (event) => {
  document.querySelectorAll('.is-older-story').forEach((card) => { card.hidden = false; });
  event.currentTarget.remove();
});

const contactForm = document.querySelector('[data-contact-form]');
const formSuccess = document.querySelector('[data-form-success]');
const contactParams = new URLSearchParams(window.location.search);
const listingId = contactParams.get('listing');
if (contactForm && /^\d{1,6}$/.test(listingId)) {
  const place = contactParams.get('place')?.trim().slice(0, 140) || 'Resource';
  const message = contactForm.querySelector('#contact-message');
  const subject = contactForm.querySelector('input[name="_subject"]');
  if (subject) subject.value = `Cell to Sunrise listing correction #${listingId}`;
  if (message && !message.value) {
    message.value = `Cell to Sunrise #${listingId} — ${place}\nWhat needs updating?\n`;
  }
  const note = document.createElement('p');
  note.className = 'comment-context';
  note.textContent = 'Report a change to ' + place + '. Include the correct number or website if you know it.';
  contactForm.before(note);
}
const commentPost = contactParams.get('post')?.trim().slice(0, 160);
const wantsUpdates = contactParams.get('subscribe') === '1';
const subscriptionCheckbox = contactForm?.querySelector('#contact-subscribe');
const subscriptionLabel = subscriptionCheckbox?.closest('label')?.querySelector('span');
if (subscriptionLabel) subscriptionLabel.textContent = 'Yes, email me when Amy publishes a new blog.';
if (contactForm && commentPost) {
  const subject = contactForm.querySelector('input[name="_subject"]');
  if (subject) subject.value = `Comment on “${commentPost}”`;
  const postField = document.createElement('input');
  postField.type = 'hidden';
  postField.name = 'Regarding post';
  postField.value = commentPost;
  contactForm.append(postField);
  const context = document.createElement('p');
  context.className = 'comment-context';
  context.textContent = `You’re commenting on: ${commentPost}`;
  contactForm.before(context);
}
if (contactForm && wantsUpdates) {
  const subject = contactForm.querySelector('input[name="_subject"]');
  const message = contactForm.querySelector('#contact-message');
  const submit = contactForm.querySelector('button[type="submit"]');
  if (subject) subject.value = 'New Cell to Self blog update signup';
  if (subscriptionCheckbox) subscriptionCheckbox.checked = true;
  if (message && !message.value) message.value = 'Please add me to the Cell to Self new blog update list.';
  if (submit) submit.textContent = 'Sign up for updates';
  const context = document.createElement('p');
  context.className = 'comment-context';
  context.textContent = 'Enter your email below to hear when Amy publishes a new blog.';
  contactForm.before(context);
}
document.querySelectorAll('.story-page .article-response .article-comment-button').forEach((commentButton) => {
  const updatesButton = document.createElement('a');
  updatesButton.className = 'button-link article-updates-button';
  updatesButton.href = '/stay-connected/?subscribe=1#contact-form';
  updatesButton.textContent = 'Get new blog updates';
  commentButton.after(updatesButton);
});
const articleResponseNote = document.querySelector('.story-page .article-response small');
if (articleResponseNote) articleResponseNote.textContent = 'Comments go privately to Amy. Update signups are never shown publicly.';
const articleSubscribeCopy = document.querySelector('.story-page .article-subscribe > p:not(.eyebrow)');
if (articleSubscribeCopy) articleSubscribeCopy.textContent = 'Sign up above for new-blog updates, or explore the complete archive.';
const storyShare = document.querySelector('.story-share');
const storyUrl = document.querySelector('link[rel="canonical"]')?.href;
if (storyShare && storyUrl) {
  const status = storyShare.querySelector('[data-share-status]');
  const textLink = storyShare.querySelector('[data-share-text]');
  if (/iPad|iPhone|iPod/.test(navigator.userAgent)) {
    textLink.href = `sms:&body=${encodeURIComponent(storyUrl)}`;
  }
  const more = storyShare.querySelector('[data-share-more]');
  if (navigator.share) {
    more.hidden = false;
    more.addEventListener('click', async () => {
      try {
        await navigator.share({ title: document.querySelector('h1').textContent, url: storyUrl });
      } catch (error) {
        if (error.name !== 'AbortError') status.textContent = 'Sharing is unavailable. Try Copy link.';
      }
    });
  }
  const copy = storyShare.querySelector('[data-share-copy]');
  if (navigator.clipboard?.writeText) {
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(storyUrl);
        status.textContent = 'Link copied.';
      } catch {
        status.textContent = 'Copy the story URL from your address bar.';
      }
    });
  }
}
if (contactForm && formSuccess && contactParams.get('sent') === '1') {
  formSuccess.hidden = false;
  contactForm.hidden = true;
  formSuccess.focus?.();
  window.history.replaceState({}, '', window.location.pathname);
}
