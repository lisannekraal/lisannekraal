import type { MapLibreMap } from 'maplibre-gl';
import designs from '../data/sticker-designs.json';
import { node } from './helpers';
import { closePanel, openPanel, showBeside, uncover } from './panel';
import { drawDesign, putSticker, removeSticker } from './stickers';

// mock behavior for now
const ROLL = 10;
const PLACING_ZOOM = 15;

// leaving a sticker
export function addPlacing(map: MapLibreMap) {
  const badge = document.getElementById('sticker-action')!;
  const roll = badge.querySelector('.sticker-roll')!;

  let left = ROLL;
  let armed = false;
  let draft: { id: number; design: string; coordinates: [number, number] } | undefined;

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
      const design = designs[0].id;
      const placed = { id: putSticker(map, { coordinates, design }), design, coordinates };
      draft = placed;
      let kept = false;
      const form = designForm(
        (chosen) => {
          placed.design = chosen;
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
        uncover(map);
      });
    }
    showBeside(map, { center: coordinates, zoom: Math.max(map.getZoom(), PLACING_ZOOM) });
  });

  setArmed(false);
}

function designForm(onChoose: (design: string) => void, onSubmit: () => void): Node[] {
  const options = designs.map((design, i) => {
    const input = node('input');
    input.type = 'radio';
    input.name = 'design';
    input.value = design.id;
    input.checked = i === 0;

    const { image, pixelRatio } = drawDesign(design);
    const picture = node('canvas');
    picture.width = image.width;
    picture.height = image.height;
    picture.style.width = `${image.width / pixelRatio}px`;
    picture.getContext('2d')!.putImageData(image, 0, 0);

    return node('label', 'sticker-option', input, picture, node('span', i === 0 ? 'tag' : '', design.label));
  });

  const choices = node('fieldset', 'sticker-options', node('legend', '', 'what will your sticker say?'), ...options);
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
