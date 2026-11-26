/** The one panel on the page. Pins, the cyclist and the sticker badge fill it with their own content. */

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

function watch(video: HTMLVideoElement) {
  playing?.pause();
  viewerVideo.src = video.currentSrc || video.src;
  viewerVideo.poster = video.poster;
  document.getElementById('viewer-name')!.textContent = video.dataset.name ?? '';
  viewer.showModal();
  viewerVideo.play().catch(() => {});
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
  if (event.target === viewer) viewer.close(); // beside the video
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
};

export function openPanel(heading: Heading, nodes: Node[], from: HTMLElement, onClose?: () => void) {
  closePanel(false);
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
}

export function closePanel(restoreFocus = true) {
  if (panel.hidden) return;
  panel.hidden = true;
  inView.disconnect();
  visible.clear();
  playing?.pause();
  playing = undefined;
  whenClosed?.();
  whenClosed = undefined;
  if (restoreFocus && openedByKeyboard) opener?.focus();
}

export function panelCover() {
  if (panel.offsetWidth < window.innerWidth) return { right: panel.offsetWidth, bottom: 0 };
  if (panel.offsetHeight < window.innerHeight) return { right: 0, bottom: panel.offsetHeight };
  return { right: 0, bottom: 0 };
}

closeButton.addEventListener('click', () => closePanel());
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !viewer.open) closePanel(); // Escape closes the viewer first
});
