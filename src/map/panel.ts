/** The one panel on the page. Pins, the cyclist and the sticker badge fill it with their own content. */

import type { MapLibreMap } from 'maplibre-gl';
import { pageTitle } from '../site/title';

const panel = document.getElementById('panel')!;
const label = document.getElementById('panel-label')!;
const content = document.getElementById('panel-content')!;
const closeButton = document.getElementById('panel-close')!;

let whenClosed: (() => void) | undefined;
let opener: HTMLElement | null = null;

// Whether the last input was the keyboard
let usingKeyboard = false;
let openedByKeyboard = false;
document.addEventListener('keydown', () => (usingKeyboard = true), true);
document.addEventListener('pointerdown', () => (usingKeyboard = false), true);

// Clips take turns. Of the ones in view, one plays; when it ends the next starts
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clips = () => [...content.querySelectorAll('video')];
const visible = new Set<HTMLVideoElement>();
let playing: HTMLVideoElement | undefined;

function playNext(after?: HTMLVideoElement) {
  playing?.pause();
  playing = undefined;
  const queue = clips().filter((video) => visible.has(video));
  if (!queue.length || calm.matches || viewer.open) return;
  playing = queue[(queue.indexOf(after!) + 1) % queue.length];
  playing.currentTime = 0;
  playing.play().catch(() => {});
}

const inView = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) visible.add(target as HTMLVideoElement);
      else visible.delete(target as HTMLVideoElement);
    }
    if (!playing || !visible.has(playing)) playNext();
  },
  { root: panel, threshold: 0.6 },
);

const viewer = document.getElementById('viewer') as HTMLDialogElement;
const viewerVideo = document.getElementById('viewer-video') as HTMLVideoElement;
const viewerImage = document.getElementById('viewer-image') as HTMLImageElement;

function show(kind: 'video' | 'image', name: string) {
  viewer.dataset.kind = kind;
  viewer.ariaLabel = name || kind;
  document.getElementById('viewer-name')!.textContent = name;
  viewer.showModal();
}

function watch(video: HTMLVideoElement) {
  playing?.pause();
  viewerVideo.src = video.currentSrc || video.src;
  viewerVideo.poster = video.poster;
  show('video', video.dataset.name ?? '');
  viewerVideo.play().catch(() => {});
}

export function viewImage(src: string, name: string, look = '') {
  viewerImage.src = src;
  viewerImage.alt = name;
  viewerImage.className = look;
  show('image', name);
}

content.addEventListener('click', (event) => {
  const video = (event.target as Element).closest('video');
  if (video && !video.controls) watch(video);
});
content.addEventListener('keydown', (event) => {
  if ((event.key === 'Enter' || event.key === ' ') && event.target instanceof HTMLVideoElement) {
    event.preventDefault();
    watch(event.target);
  }
});
document.getElementById('viewer-close')!.addEventListener('click', () => viewer.close());
viewer.addEventListener('click', (event) => {
  if (event.target === viewer) viewer.close(); // beside what is shown
});
viewer.addEventListener('close', () => {
  viewerVideo.pause();
  viewerVideo.removeAttribute('src');
  playNext(playing);
});

type Heading = {
  label: string;
  pin?: string;
  status?: string;
  compact?: boolean;
  path?: string;
  title?: string;
};

const { home = '/', title: homeTitle = document.title } = document.documentElement.dataset;
const currentPath = () => location.pathname.replace(/(.)\/$/, '$1');

let shown: Heading | undefined;
let addressPending = false;

function showAddress() {
  addressPending = false;
  const path = shown?.path ?? home;
  if (currentPath() !== path) history.pushState(null, '', path);
  document.title = pageTitle(homeTitle, shown?.title);
}

function addressFollowsPanel(heading?: Heading) {
  shown = heading;
  if (addressPending) return;
  addressPending = true;
  setTimeout(showAddress);
}

export function followAddress(open: (path: string) => void) {
  const follow = () => (currentPath() === home ? closePanel(false) : open(currentPath()));
  addEventListener('popstate', follow);
  follow();
}

export function openPanel(heading: Heading, nodes: Node[], from: HTMLElement, onClose?: () => void) {
  hidePanel();
  opener = from;
  openedByKeyboard = usingKeyboard;
  whenClosed = onClose;
  label.textContent = heading.label;
  if (heading.pin) label.dataset.pin = heading.pin;
  else delete label.dataset.pin;
  if (heading.status) label.dataset.status = heading.status;
  else delete label.dataset.status;
  panel.dataset.size = heading.compact ? 'compact' : 'full';
  content.replaceChildren(...nodes);
  for (const video of clips()) {
    video.controls = calm.matches;
    video.addEventListener('ended', () => playNext(video));
    inView.observe(video);
  }
  panel.hidden = false;
  panel.scrollTop = 0;
  if (openedByKeyboard) closeButton.focus();
  addressFollowsPanel(heading);
}

function hidePanel() {
  if (panel.hidden) return;
  panel.hidden = true;
  inView.disconnect();
  visible.clear();
  playing?.pause();
  playing = undefined;
  whenClosed?.();
  whenClosed = undefined;
}

export function closePanel(restoreFocus = true) {
  if (panel.hidden) return;
  hidePanel();
  addressFollowsPanel();
  if (restoreFocus && openedByKeyboard) opener?.focus();
}

/** How long the map takes to move beside the panel and back, in ms. */
const MOVE_MS = 900;
const moveDuration = () => (calm.matches ? 0 : MOVE_MS);

/** The part of the map the open panel hides, or nothing when it hides all of it (mobile) */
function panelCover() {
  if (panel.offsetWidth < window.innerWidth) return { right: panel.offsetWidth, bottom: 0 };
  if (panel.offsetHeight < window.innerHeight) return { right: 0, bottom: panel.offsetHeight };
}

/** Moves the map so the spot sits in the part the panel leaves free. A panel over the whole map leaves it where it is. */
export function showBeside(map: MapLibreMap, spot: { center: [number, number]; zoom?: number }) {
  const padding = panelCover();
  if (padding) map.easeTo({ ...spot, padding, duration: moveDuration() });
}

/** Gives the map back the room the panel took. */
export function uncover(map: MapLibreMap) {
  map.easeTo({ padding: { right: 0, bottom: 0 }, duration: moveDuration() });
}

closeButton.addEventListener('click', () => closePanel());

//close
document.addEventListener(
  'click',
  (event) => {
    const target = event.target as Node;
    if (panel.dataset.size === 'compact' || panel.contains(target) || viewer.contains(target)) return;
    closePanel(false);
  },
  true,
);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !viewer.open) closePanel(); // Escape closes the viewer first
});
