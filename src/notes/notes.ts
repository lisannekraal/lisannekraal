import { marked } from 'marked';
import entries from '../data/notes.json';

const images = import.meta.glob<ImageMetadata>('../assets/images/*', { import: 'default', eager: true });
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export const notes = entries
  .filter((entry) => !entry.draft)
  .map((entry) => {
    const image = images[`../assets/images/${entry.image}`];
    if (!image) throw new Error(`No image ${entry.image} in src/assets/images for note ${entry.id}`);
    return {
      ...entry,
      image,
      path: `/notes/${entry.id}`,
      dateText: day.format(new Date(entry.date)),
      html: marked.parse(entry.body, { async: false }),
    };
  })
  .sort((a, b) => b.date.localeCompare(a.date));

export type Note = (typeof notes)[number];
