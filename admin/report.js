const element = id => document.getElementById(id);
const formatDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const number = new Intl.NumberFormat('en-US');
const sum = counts => Object.values(counts || {}).reduce((total, n) => total + n, 0);

function combine(rows, field) {
  const totals = new Map();
  for (const row of rows) {
    for (const [label, count] of Object.entries(row[field] || {})) {
      totals.set(label, (totals.get(label) || 0) + count);
    }
  }
  return [...totals.entries()].sort((a, b) => b[1] - a[1]);
}

function list(id, entries, emptyMessage) {
  const items = entries.map(([label, count]) => {
    const item = document.createElement('li');
    const isPage = id === 'top-pages' && /^\/(?:[a-z0-9-]+\/)*$/.test(label);
    const name = document.createElement(isPage ? 'a' : 'span');
    if (isPage) {
      name.href = label;
      name.target = '_blank';
      name.rel = 'noopener';
      name.textContent = label === '/' ? 'Home' : label.split('/').at(-2).replaceAll('-', ' ');
      name.title = label;
    } else name.textContent = label;
    const value = document.createElement('strong');
    value.textContent = number.format(count);
    item.append(name, value);
    return item;
  });
  element(id).replaceChildren(...(items.length ? items : [emptyMessage]));
}

function drawReport(rows, days, clicks) {
  const dates = new Map(rows.map(row => [row.day, row]));
  const today = new Date();
  const historyStart = '2026-11-27';
  const liveStart = '2026-12-26';
  const series = Array.from({ length: days }, (_, i) => {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() - days + 1 + i);
    const key = date.toISOString().slice(0, 10);
    const row = dates.get(key);
    return { key, date: formatDate.format(date), views: sum(row?.pages), leads: sum(row?.leads) };
  }).filter(item => item.key >= historyStart);
  const max = Math.max(1, ...series.map(item => item.views));
  const caption = element('chart-dates');
  const showDay = item => {
    caption.textContent = `${item.date} · ${item.views} views · ${item.key < liveStart ? 'Forms untracked' : item.leads + ' submissions'}`;
  };
  element('view-chart').replaceChildren(...series.map(item => {
    const bar = document.createElement('span');
    bar.style.height = `${Math.max(2, item.views / max * 100)}%`;
    if (!item.views) bar.style.background = '#d8ded9';
    bar.tabIndex = 0;
    bar.setAttribute('role', 'img');
    bar.setAttribute('aria-label', `${item.date}, ${item.views} views, ${item.key < liveStart ? 'forms untracked' : item.leads + ' submissions'}`);
    bar.addEventListener('focus', () => showDay(item));
    bar.addEventListener('pointerenter', () => showDay(item));
    bar.addEventListener('click', () => showDay(item));
    return bar;
  }));
  showDay(series.at(-1));
  const pages = combine(rows, 'pages');
  const totals = {
    'total-views': series.reduce((n, item) => n + item.views, 0),
    'sunrise-views': rows.reduce((n, row) => n + (row.pages?.['/sunrise/'] || 0), 0),
    'total-leads': series.reduce((n, item) => n + item.leads, 0),
    'total-updates': rows.reduce((n, row) => n + row.updates, 0),
  };
  for (const [id, count] of Object.entries(totals)) element(id).textContent = number.format(count);
  const more = element('more-pages');
  more.hidden = pages.length <= 8;
  function showPages(all) {
    list('top-pages', all ? pages : pages.slice(0, 8), 'No page views in this period.');
    more.textContent = all ? 'Show top 8' : 'Show all pages';
    more.onclick = () => showPages(!all);
  }
  showPages(false);
  const countClicks = label => clicks.reduce((n, row) => n + (row.label === label ? row.total : 0), 0);
  list('housing-clicks', [
    ['Browse local housing', countClicks('directory')],
    ['Build a reentry plan', countClicks('plan')],
  ]);
  list('sources', combine(rows, 'sources'), 'No traffic sources in this period.');
  list('lead-types', combine(rows, 'leads'), 'No recorded submissions in this period.');
  element('coverage').textContent = 'Daily totals use UTC. November 27 through December 25, 2026 shows Vercel page views. From December 26, the site counts page loads and returns from FormSubmit in the same tab. These are approximate counts. A submission can also include an update request.';
  element('report-status').textContent = `${series[0].date} – ${series.at(-1).date} · Includes today`;
}

export function setupReport(request) {
  const writing = element('show-writing');
  const report = element('show-report');
  const period = element('period');
  const refresh = element('refresh-report');
  const status = element('report-status');
  const results = element('report-results');
  async function load() {
    refresh.disabled = period.disabled = true;
    results.hidden = true;
    status.textContent = 'Loading traffic…';
    try {
      const days = Number(period.value);
      const today = new Date();
      const end = today.toISOString().slice(0, 10);
      today.setUTCDate(today.getUTCDate() - days + 1);
      const start = today.toISOString().slice(0, 10);
      const [rows, clicks] = await Promise.all([
        request('/rest/v1/rpc/desk_report', {
          method: 'POST', body: JSON.stringify({ period_days: days }),
        }),
        request(`/rest/v1/desk_metrics?select=label,total&metric=eq.click&day=gte.${start}&day=lte.${end}`),
      ]);
      drawReport(rows, days, clicks);
      results.hidden = false;
    } catch {
      status.textContent = 'Couldn’t load the report. Try Refresh or sign in again.';
    } finally {
      refresh.disabled = period.disabled = false;
    }
  }
  function switchView(active) {
    const viewingReport = active === report;
    writing.setAttribute('aria-pressed', String(!viewingReport));
    report.setAttribute('aria-pressed', String(viewingReport));
    element('workspace').hidden = viewingReport;
    element('report').hidden = !viewingReport;
    element('desk-title').textContent = active.textContent;
    document.querySelector('.desk-intro').hidden = viewingReport;
    if (viewingReport && !refresh.disabled) load();
  }
  document.querySelector('.desk-switch').hidden = false;
  writing.onclick = () => switchView(writing);
  report.onclick = () => switchView(report);
  period.onchange = refresh.onclick = load;
}
