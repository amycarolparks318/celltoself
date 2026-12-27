import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { formatWriting } from '../admin/story-format.js';

const folder = new URL('../content/published/', import.meta.url);

export async function readPublishedPosts(categories) {
  const files = await readdir(folder).catch((error) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  const posts = await Promise.all(files.filter((file) => file.endsWith('.json')).map(async (file) => {
    const story = JSON.parse(await readFile(new URL(file, folder), 'utf8'));
    const selected = story.categories.map((slug) => categories.find((category) => category.slug === slug));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(story.date) || !/^[a-z0-9-]+$/.test(story.slug) ||
        !selected.length || selected.some((category) => !category)) throw new Error(`Invalid published story: ${file}`);
    if (story.image) {
      await mkdir('assets/media/published', { recursive: true });
      await writeFile(`assets/media/published/${story.slug}.jpg`, Buffer.from(story.image.data, 'base64'));
    }
    return {
      featuredImage: story.image ? `https://celltoself.com/wp-content/uploads/published/${story.slug}.jpg` : undefined,
      featuredImageAlt: story.image?.alt || story.title,
      date: story.date, slug: story.slug, title: story.title, categories: selected,
      ...formatWriting(story.body),
    };
  }));
  return posts.sort((left, right) => right.date.localeCompare(left.date) || left.slug.localeCompare(right.slug));
}
