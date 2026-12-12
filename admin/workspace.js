const byId = (id) => document.getElementById(id);
const status = byId('status');
const login = byId('login');
const workspace = byId('workspace');
const editor = byId('editor');
let config;
let token;
let selected;

async function request(path, options = {}) {
  const response = await fetch(config.url + path, {
    ...options,
    headers: {
      apikey: config.key,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (!response.ok) throw new Error('The request failed. Check your sign-in and try again.');
  return response.json();
}

function edit(entry) {
  selected = entry?.id;
  byId('editor-heading').textContent = entry ? 'Edit saved writing' : 'New idea or draft';
  document.querySelectorAll('#entries button').forEach((button) => {
    if (button.dataset.entry === selected) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  });
  byId('kind').value = entry?.kind ?? 'idea';
  byId('title').value = entry?.title ?? '';
  byId('body').value = entry?.body ?? '';
}

async function loadEntries() {
  const entries = await request('/rest/v1/blog_workspace?select=id,kind,title,body&order=updated_at.desc');
  byId('empty-entries').hidden = entries.length > 0;
  byId('entries').replaceChildren(...entries.map((entry) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.entry = entry.id;
    if (selected === entry.id) button.setAttribute('aria-current', 'true');
    const label = document.createElement('small');
    label.textContent = entry.kind === 'idea' ? 'Idea' : 'Draft';
    button.append(label, entry.title);
    button.addEventListener('click', () => {
      edit(entry);
      byId('title').focus();
    });
    item.append(button);
    return item;
  }));
}

function submit(form, run) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    status.textContent = '';
    try {
      await run();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
}

submit(login, async () => {
  const session = await request('/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: JSON.stringify({ email: byId('email').value, password: byId('password').value }),
  });
  byId('password').value = '';
  token = session.access_token;
  try {
    const memberships = await request('/rest/v1/blog_admins?select=user_id');
    if (!memberships.length) throw new Error('This account does not have writing desk access.');
    await loadEntries();
  } catch (error) {
    token = undefined;
    throw error;
  }
  login.hidden = true;
  workspace.hidden = false;
  byId('logout').hidden = false;
  byId('new-entry').focus();
});

submit(editor, async () => {
  const target = selected ? `?id=eq.${encodeURIComponent(selected)}` : '';
  const [saved] = await request('/rest/v1/blog_workspace' + target, {
    method: selected ? 'PATCH' : 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({
      kind: byId('kind').value,
      title: byId('title').value.trim(),
      body: byId('body').value,
    }),
  });
  if (!saved) throw new Error('The entry could not be saved.');
  selected = saved.id;
  byId('editor-heading').textContent = 'Edit saved writing';
  status.textContent = 'Saved privately.';
  await loadEntries();
});

byId('new-entry').addEventListener('click', () => {
  edit();
  byId('title').focus();
});
byId('logout').addEventListener('click', () => location.reload());

try {
  const response = await fetch('/api/blog-admin-config');
  if (!response.ok) throw new Error();
  config = await response.json();
  login.hidden = false;
} catch {
  status.textContent = 'The writing desk is waiting for its Supabase connection.';
}
