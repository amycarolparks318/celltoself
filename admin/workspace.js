import { setupReport } from './report.js?v=6';
import { formatWriting, timeSinceRelease } from './story-format.js';

const byId = (id) => document.getElementById(id);
const status = byId('status');
const login = byId('login');
const workspace = byId('workspace');
const editor = byId('editor');
const storyPreview = byId('story-preview');
const previewImage = byId('preview-image');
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

const photo = byId('photo');
function clearPhoto() {
  photo.value = '';
  URL.revokeObjectURL(byId('photo-preview').src);
  byId('photo-preview').removeAttribute('src');
  byId('photo-details').hidden = true;
  byId('photo-alt').value = '';
}
photo.addEventListener('change', () => {
  const file = photo.files[0];
  if (!file) return clearPhoto();
  URL.revokeObjectURL(byId('photo-preview').src);
  byId('photo-preview').src = URL.createObjectURL(file);
  byId('photo-details').hidden = false;
});
byId('remove-photo').addEventListener('click', clearPhoto);

async function preparePhoto(file) {
  if (!file) return undefined;
  const preview = byId('photo-preview');
  try {
    await preview.decode();
  } catch {
    throw new Error('Choose a readable JPG, PNG, or WebP picture.');
  }
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1600 / Math.max(preview.naturalWidth, preview.naturalHeight));
  canvas.width = Math.max(1, Math.round(preview.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(preview.naturalHeight * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(preview, 0, 0, canvas.width, canvas.height);
  for (const quality of [.9, .8, .68, .55]) {
    const data = canvas.toDataURL('image/jpeg', quality).split(',')[1];
    if (data.length <= 850000) return { data, alt: byId('photo-alt').value.trim() };
  }
  throw new Error('Please choose a smaller picture. Your writing is still in the editor.');
}

// Read from the editor so unsaved changes never have to leave this tab.
byId('preview').addEventListener('click', async () => {
  const title = byId('title').value.trim() || 'Untitled story';
  const body = byId('body').value.trim();
  const series = editor.querySelector('[name="series"]:checked');
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Chicago' }).format(new Date());
  byId('preview-series').textContent = series?.closest('label').textContent.trim() || 'Stories';
  byId('preview-timeline').dateTime = date;
  byId('preview-timeline').textContent = timeSinceRelease(date);
  byId('preview-title').textContent = title;
  byId('preview-content').innerHTML = formatWriting(body || 'Your writing will appear here.').content;

  try {
    const image = await preparePhoto(photo.files[0]);
    if (image) {
      previewImage.alt = image.alt || title;
      previewImage.src = 'data:image/jpeg;base64,' + image.data;
      previewImage.hidden = false;
    }
  } catch (error) {
    status.textContent = error.message;
    return;
  }
  storyPreview.showModal();
  storyPreview.scrollTop = 0;
});

storyPreview.addEventListener('close', () => {
  previewImage.hidden = true;
  previewImage.removeAttribute('src');
  byId('preview-content').replaceChildren();
});

function edit(entry) {
  clearPhoto();
  selected = entry?.id;
  byId('published-link').hidden = true;
  editor.querySelectorAll('[name="series"]').forEach((input) => { input.checked = false; });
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
    const buttons = [...form.querySelectorAll('button[type="submit"], button:not([type])')];
    buttons.forEach((button) => { button.disabled = true; });
    status.textContent = '';
    try {
      await run(event.submitter);
    } catch (error) {
      status.textContent = error.message;
    } finally {
      buttons.forEach((button) => { button.disabled = false; });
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
  setupReport(request);
  byId('logout').hidden = false;
  byId('new-entry').focus();
});

submit(editor, async (submitter) => {
  const publishing = submitter?.id === 'publish';
  const categories = [...editor.querySelectorAll('[name="series"]:checked')].map((input) => input.value);
  if (publishing) {
    if (byId('kind').value !== 'draft' || !byId('body').value.trim() || !categories.length) {
      throw new Error('Choose Draft, enter the story, and select at least one series.');
    }
    if (!window.confirm('Publish this draft publicly on Cell to Self?')) return;
  }
  const image = publishing ? await preparePhoto(photo.files[0]) : undefined;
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
  if (!publishing) return;
  const response = await fetch('/api/publish-blog', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: saved.id, categories, image }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Publishing failed. Your private draft is saved.');
  const link = byId('published-link');
  link.href = result.url;
  link.hidden = false;
  status.textContent = 'Submitted for publication. The story will be available after Vercel finishes deploying.';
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
