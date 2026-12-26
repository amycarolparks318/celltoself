window.va = window.va || function () {
  (window.vaq = window.vaq || []).push(arguments);
};

window.va('beforeSend', (event) => {
  const url = new URL(event.url);
  url.search = '';
  url.hash = '';
  return { ...event, url: url.href };
});

const analyticsScript = document.createElement('script');
analyticsScript.src = '/_vercel/insights/script.js';
document.head.append(analyticsScript);

function trafficSource() {
  if (!document.referrer) return 'Direct or unknown';
  const host = new URL(document.referrer).hostname;
  if (/(^|\.)celltoself\.com$/.test(host)) return 'Internal';
  if (/(^|\.)(google\.com|bing\.com|duckduckgo\.com|search\.yahoo\.com|ecosia\.org)$/.test(host)) return 'Search';
  if (/(^|\.)(facebook\.com|instagram\.com|linkedin\.com|t\.co|reddit\.com|threads\.net|pinterest\.com)$/.test(host)) return 'Social';
  return 'Other sites';
}

function recordActivity() {
  const path = location.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/');
  const activity = { path, source: trafficSource() };
  const form = document.querySelector('[data-contact-form]');
  // Count only a same-tab return from a submitted form. Keep the actual fields with FormSubmit.
  if (form) {
    const key = 'cell-to-self:pending-form';
    const params = new URLSearchParams(location.search);
    form.addEventListener('submit', () => {
      if (form.elements._honey.value) return;
      const lead = params.has('post') ? 'Story comment' : params.has('listing') ? 'Listing correction'
        : params.get('subscribe') === '1' ? 'Update signup' : 'Message';
      try {
        sessionStorage.setItem(key, JSON.stringify({
          lead, updates: form.querySelector('#contact-subscribe').checked, time: Date.now(),
        }));
      } catch { /* Storage is optional for sending messages. */ }
    });
    try {
      const pending = JSON.parse(sessionStorage.getItem(key));
      sessionStorage.removeItem(key);
      if (pending && document.querySelector('[data-form-success]:not([hidden])') &&
          Date.now() - pending.time < 30 * 60 * 1000) {
        activity.lead = pending.lead;
        activity.updates = pending.updates;
      }
    } catch { /* Page views work even when storage is blocked. */ }
  }
  sendActivity(activity);
}

function sendActivity(activity) {
  fetch('/api/activity', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(activity), referrerPolicy: 'origin', credentials: 'omit', keepalive: true,
  }).catch(() => {});
}

if (['www.celltoself.com', 'celltoself.com'].includes(location.hostname) && !navigator.webdriver) {
  recordActivity();
  document.querySelectorAll('a[data-housing-click]').forEach(link => {
    link.addEventListener('click', () => {
      sendActivity({ path: location.pathname.replace(/index\.html$/, ''), click: link.dataset.housingClick });
    });
  });
}
