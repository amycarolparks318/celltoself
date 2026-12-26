import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import handler from '../api/activity.js';

const script = await readFile('analytics.js', 'utf8');
const storage = new Map();
const records = [];
function visit(search, success = false) {
  const form = {
    elements: { _honey: { value: '' } },
    querySelector: () => ({ checked: true }),
    addEventListener: (_, listener) => { form.submit = listener; },
  };
  runInNewContext(script, {
    location: { hostname: 'www.celltoself.com', pathname: '/stay-connected/', search },
    document: {
      referrer: 'https://www.google.com/?q=private',
      head: { append() {} }, createElement: () => ({}),
      querySelector: selector => selector === '[data-contact-form]' ? form : success,
      querySelectorAll: () => [],
    },
    navigator: {}, window: {}, URL, URLSearchParams,
    sessionStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key),
    },
    fetch: async (_, options) => records.push(JSON.parse(options.body)),
  });
  return form;
}
visit('?sent=1', true);
assert.equal(records.at(-1).lead, undefined);
visit('?post=private').submit();
visit('?sent=1', true);
assert.deepEqual(records.at(-1), { path: '/stay-connected/', source: 'Search', lead: 'Story comment', updates: true });
visit('?sent=1', true);
assert.equal(records.at(-1).lead, undefined);
visit('?subscribe=1').submit();
visit('?sent=1', true);
assert.equal(records.at(-1).lead, 'Update signup');

process.env.VERCEL_ENV = 'production';
const path = '/florida-housing-after-prison/';
const linksByKind = new Map();
const links = ['directory', 'plan'].map(housingClick => ({
  dataset: { housingClick },
  addEventListener: (_, callback) => { linksByKind.set(housingClick, callback); },
}));
runInNewContext(script, {
  location: { hostname: 'www.celltoself.com', pathname: path, search: '?county=private' },
  document: {
    referrer: '', head: { append() {} }, createElement: () => ({}),
    querySelector: () => null, querySelectorAll: () => links,
  },
  navigator: {}, window: {}, URL, URLSearchParams,
  fetch: async (_, options) => {
    assert.equal(options.keepalive, true);
    records.push(JSON.parse(options.body));
  },
});
linksByKind.get('directory')();
linksByKind.get('plan')();
assert.deepEqual(records.splice(-3), [
  { path, source: 'Direct or unknown' }, { path, click: 'directory' }, { path, click: 'plan' },
]);
process.env.SUPABASE_URL = 'https://example.invalid';
process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
const headers = { origin: 'https://www.celltoself.com', 'content-type': 'application/json' };
const reply = { setHeader() {}, status(n) { this.code = n; return this; }, end() {} };
const requests = [];
const originalFetch = globalThis.fetch;
try {
  globalThis.fetch = async (_, options) => {
    requests.push(JSON.parse(options.body));
    return { ok: true };
  };
  for (const body of [{ path: '/admin/' }, { path: '/stories/', lead: 'Message' },
    { path: '/sunrise/?email=private' }, { path: '/', updates: true }, { path: '/', source: 'private' }]) {
    await handler({ method: 'POST', headers, body: { source: 'Search', ...body } }, reply);
    assert.equal(reply.code, 400);
  }
  assert.equal(requests.length, 0);
  for (const body of [{ path, click: 'plan', lead: 'Message' }, { path, click: 'unknown' },
    { path: '/', click: 'plan' }, { path, source: 'Search', click: 'directory' }]) {
    await handler({ method: 'POST', headers, body }, reply);
    assert.equal(reply.code, 400);
  }
  for (const click of ['directory', 'plan']) {
    await handler({ method: 'POST', headers, body: { path, click, county: 'private' } }, reply);
    assert.equal(reply.code, 204);
    assert.deepEqual(requests.shift(), { action_name: click });
  }
  await handler({ method: 'POST', headers, body: { ...records.at(-1), email: 'private' } }, reply);
  assert.equal(reply.code, 204);
  assert.deepEqual(requests, [{ page_path: '/stay-connected/', source_group: 'Search', lead_kind: 'Update signup', wants_updates: true }]);
} finally {
  globalThis.fetch = originalFetch;
}
console.log('Activity checks passed for successful returns, refreshes, input validation and privacy.');
