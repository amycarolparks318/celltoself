// Shared by the private preview and the public story builder.
const html = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function formatWriting(body) {
  const paragraphs = body.trim().split(/\r?\n\s*\r?\n/);
  return {
    excerpt: html(paragraphs[0]),
    content: paragraphs.map((paragraph) => `<p>${html(paragraph).replace(/\r?\n/g, '<br>')}</p>`).join('\n'),
  };
}

const releaseDate = new Date('2025-11-14T12:00:00Z');
export function timeSinceRelease(date) {
  const written = new Date(`${date}T12:00:00Z`);
  const days = Math.max(0, Math.round((written - releaseDate) / 86400000));
  if (days < 14) return `${days} day${days === 1 ? '' : 's'} out of prison`;
  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return `${weeks} week${weeks === 1 ? '' : 's'} out of prison`;
  }
  const months = Math.max(1, Math.floor(days / 30.4375));
  return `${months} month${months === 1 ? '' : 's'} out of prison`;
}
