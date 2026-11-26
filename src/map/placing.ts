import type { MapLibreMap } from 'maplibre-gl';
import stamps from '../data/stamps.json';
import { node } from './helpers';
import { closePanel, openPanel, panelCover } from './panel';
import { drawStamp, putSticker, removeSticker } from './stickers';

// mock behavior for now
const ROLL = 10;
const PLACING_ZOOM = 15;

// leaving a sticker
export function addPlacing(map: MapLibreMap) {
  const badge = document.getElementById('sticker-action')!;
  const roll = badge.querySelector('.sticker-roll')!;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = () => (calm.matches ? 0 : 500);

  let left = ROLL;
  let armed = false;
  let draft: { id: number; stamp: string; coordinates: [number, number] } | undefined;

  const setArmed = (on: boolean) => {
    armed = on;
    document.documentElement.dataset.placing = on ? 'on' : 'off';
    badge.setAttribute('aria-pressed', String(on));
    if (on) roll.replaceChildren('choose a place on the map');
    else roll.replaceChildren(node('span', 'sticker-count', String(left)), ' left on your roll');
  };

  badge.addEventListener('click', () => {
    if (armed) closePanel(), setArmed(false);
    else if (left > 0) setArmed(true);
  });

  map.on('click', (event) => {
    if (!armed || !(event.originalEvent.target instanceof HTMLCanvasElement)) return;
    const coordinates = event.lngLat.toArray() as [number, number];

    if (draft) {
      draft.coordinates = coordinates;
      putSticker(map, draft);
    } else {
      const stamp = stamps[0].id;
      const placed = { id: putSticker(map, { coordinates, stamp }), stamp, coordinates };
      draft = placed;
      let kept = false;
      const form = stampForm(
        (chosen) => {
          placed.stamp = chosen;
          putSticker(map, placed);
        },
        () => {
          kept = true;
          left -= 1;
          closePanel();
        },
      );
      openPanel({ label: 'leave a sticker', compact: true }, form, badge, () => {
        if (!kept) removeSticker(map, placed.id);
        draft = undefined;
        setArmed(false);
        map.easeTo({ padding: { right: 0, bottom: 0 }, duration: ease() });
      });
    }
    map.easeTo({ center: coordinates, zoom: Math.max(map.getZoom(), PLACING_ZOOM), padding: panelCover(), duration: ease() });
  });

  setArmed(false);
}

function stampForm(onChoose: (stamp: string) => void, onSubmit: () => void): Node[] {
  const options = stamps.map((stamp, i) => {
    const input = node('input');
    input.type = 'radio';
    input.name = 'stamp';
    input.value = stamp.id;
    input.checked = i === 0;

    const { image, pixelRatio } = drawStamp(stamp);
    const picture = node('canvas');
    picture.width = image.width;
    picture.height = image.height;
    picture.style.width = `${image.width / pixelRatio}px`;
    picture.getContext('2d')!.putImageData(image, 0, 0);

    return node('label', 'stamp-option', input, picture, node('span', i === 0 ? 'tag' : '', stamp.label));
  });

  const choices = node('fieldset', 'stamp-options', node('legend', '', 'what will your sticker say?'), ...options);
  choices.addEventListener('change', (event) => {
    const chosen = event.target as HTMLInputElement;
    for (const option of options) option.lastElementChild!.className = option.contains(chosen) ? 'tag' : '';
    onChoose(chosen.value);
  });

  const submit = node('button', 'button', 'stick it');
  submit.type = 'button';
  submit.addEventListener('click', onSubmit);

  return [
    node('p', 'panel-lead', 'Thanks for helping me spread stickers. Below you can pick what it says and submit.'),
    choices,
    node('p', 'panel-note', 'click the map again to move it'),
    node('div', 'panel-actions', submit),
  ];
}
