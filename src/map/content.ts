import about from '../data/about.json';
import contact from '../data/contact.json';
import pins from '../data/pins.json';
import { node } from './helpers';

/** What goes inside the panel. A project's own text comes from src/data/pins.json, the about text from src/data/about.json. */

export type Pin = {
  id: string;
  title: string;
  status: string;
  year?: string;
  area: string;
  coordinates: number[];
  url?: string;
  video?: string;
  lead?: string;
  goal?: string;
  description?: string;
  features?: string[];
  infrastructure?: string;
  notes?: string;
  releases?: Record<string, string>;
};

export const projects: Pin[] = pins;

const row = (label: string, value: Node | string) => node('div', '', node('dt', '', label), node('dd', '', value));

function link(url: string) {
  const anchor = node('a', '', url.replace(/^https?:\/\//, '').replace(/\/$/, ''));
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener';
  return anchor;
}

export const emailAddress = () => `${contact.email.user}@${contact.email.domain}`;

const EMAIL = '[email]';
function withEmail(text: string): Node | string {
  if (!text.includes(EMAIL)) return text;
  const [before, ...after] = text.split(EMAIL);
  const anchor = node('a', '', emailAddress());
  anchor.href = `mailto:${emailAddress()}`;
  const result = document.createDocumentFragment();
  result.append(before, anchor, after.join(EMAIL));
  return result;
}

const videoFiles = import.meta.glob<string>('/video/*/*.mp4', { query: '?url', import: 'default', eager: true });
const posterFiles = import.meta.glob<ImageMetadata>('/video/*/*.webp', { import: 'default', eager: true });

type Clip = { name: string; video: string; poster?: ImageMetadata; release?: number };

const WIDE = 1.5;
const isWide = (clip: Clip | undefined) => !!clip?.poster && clip.poster.width / clip.poster.height >= WIDE;

function clipsIn(folder: string | undefined): Clip[] {
  if (!folder) return [];
  const prefix = `/video/${folder}/`;
  return Object.keys(videoFiles)
    .filter((path) => path.startsWith(prefix))
    .sort()
    .map((path) => {
      const [, release, name] = path.slice(prefix.length, -4).match(/^(?:r(\d+)|\d+)-(.+)$/) ?? [];
      return {
        name: (name ?? path.slice(prefix.length, -4)).replaceAll('-', ' '),
        video: videoFiles[path],
        poster: posterFiles[path.replace(/\.mp4$/, '.webp')],
        release: release ? Number(release) : undefined,
      };
    });
}

function clip({ name, video, poster }: Clip) {
  const player = node('video', 'panel-clip');
  player.src = video;
  if (poster) player.poster = poster.src;
  player.muted = true;
  player.playsInline = true;
  player.preload = 'none';
  player.tabIndex = 0;
  player.dataset.name = name;
  player.setAttribute('aria-label', `${name}: watch larger`);
  return node('figure', '', player, node('figcaption', '', node('b', '', name)));
}

/**
 * Clips in a row to scroll sideways, as tiles: an upright clip is a tile by itself, and two wide
 * clips that follow each other share one, stacked. Every wide clip is the same size
 */
function clipRow(clips: Clip[]) {
  const tiles: HTMLElement[] = [];
  for (let i = 0; i < clips.length; i++) {
    if (!isWide(clips[i])) {
      tiles.push(clip(clips[i]));
      continue;
    }
    const stack = node('div', 'clip-stack', clip(clips[i]));
    if (isWide(clips[i + 1])) stack.append(clip(clips[++i]));
    tiles.push(stack);
  }
  return node('div', 'panel-clips', ...tiles);
}

const FACTS = ['goal', 'description', 'features', 'infrastructure', 'notes'] as const;

const LISTS = new Set(['features', 'what-i-do']);

function factRow(field: string, value: string | string[]) {
  const label = field.replaceAll('-', ' ');
  if (typeof value === 'string') return row(label, withEmail(value));
  if (LISTS.has(field)) return row(label, node('ul', '', ...value.map((item) => node('li', '', item))));
  const paragraphs = document.createDocumentFragment();
  paragraphs.append(...value.map((item) => node('p', '', item)));
  return row(label, paragraphs);
}

export function projectContent(pin: Pin): Node[] {
  const clips = clipsIn(pin.video);
  const facts = FACTS.flatMap((fact) => {
    const value = pin[fact];
    return value?.length ? [factRow(fact, value)] : [];
  });
  const main = clips.filter((item) => item.release === undefined);
  // A release exists when it has clips, text in pins.json, or both.
  const releases = [
    ...new Set([...clips.flatMap((item) => item.release ?? []), ...Object.keys(pin.releases ?? {}).map(Number)]),
  ].sort((a, b) => b - a);
  const clipsOf = (release: number) => clips.filter((item) => item.release === release);

  return [
    node(
      'dl',
      'panel-meta',
      ...(pin.year ? [row('Year', pin.year)] : []),
      row('Location', pin.area),
      ...(pin.url ? [row('Url', link(pin.url))] : []),
      row('Status', pin.status),
    ),
    ...(pin.lead ? [node('p', 'panel-lead', pin.lead)] : []),
    ...(main.length ? [clipRow(main)] : []),
    ...(facts.length ? [node('dl', 'panel-rows', ...facts)] : []),
    ...(releases.length
      ? [
          node('h3', '', 'releases'),
          node(
            'div',
            'panel-releases',
            ...releases.map((release) =>
              node(
                'article',
                '',
                ...(clipsOf(release).length ? [clipRow(clipsOf(release))] : []),
                node('p', 'panel-date', `release ${release}`),
                ...(pin.releases?.[release] ? [node('p', '', pin.releases[release])] : []),
              ),
            ),
          ),
        ]
      : []),
  ];
}

export function aboutContent(): Node[] {
  return [
    node('p', 'panel-meta', 'full-stack platform developer'),
    node('p', 'panel-lead', 'Building digital infrastructure for communities'),
    node(
      'dl',
      'panel-rows',
      ...Object.entries(about).map(([field, value]) => factRow(field, value)),
    ),
  ];
}
