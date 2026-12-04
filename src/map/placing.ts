import type { MapLibreMap } from 'maplibre-gl';
import { designs } from './designs';
import { node } from './helpers';
import { closePanel, openPanel, showBeside, uncover } from './panel';
import { putSticker, removeSticker, stick } from './stickers';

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
          stick(map, placed.id);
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

    const picture = node('img', 'sticker-art');
    picture.src = design.art;
    picture.alt = '';

    return node('label', 'sticker-option', input, picture, node('span', '', design.label));
  });

  const choices = node('fieldset', 'sticker-options', ...options);
  choices.addEventListener('change', (event) => {
    onChoose((event.target as HTMLInputElement).value);
  });
  swipeThrough(
    choices,
    options.map((option) => option.control as HTMLInputElement),
  );

  const submit = node('button', 'button', 'stick it');
  submit.type = 'button';
  submit.addEventListener('click', onSubmit);

  return [
    node('p', 'panel-lead', 'To help me spread stickers, pick what it says and submit'),
    choices,
    node('p', 'panel-note', 'click the map again to move it'),
    node('div', 'panel-actions', submit),
  ];
}

function swipeThrough(choices: HTMLElement, inputs: HTMLInputElement[]) {
  const count = inputs.length;
  const half = Math.floor(count / 2);
  const chosen = () => inputs.findIndex((input) => input.checked);

  const arrange = () => {
    const middle = chosen();
    inputs.forEach((input, i) => {
      const placeInLoop = ((i - middle + half + count) % count) - half;
      input.parentElement!.style.setProperty('--offset', String(placeInLoop));
    });
  };

  const choose = (index: number) => {
    const input = inputs[(index + count) % count];
    input.checked = true;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };

  const FLICK_PX_PER_MS = 0.4;
  const FLICK_ENDS_AFTER_MS = 80;
  let step = 0;
  let touch: { startX: number; midSlide: number; x: number; time: number; speed: number } | undefined;

  const drag = (px: number) => {
    choices.dataset.dragging = '';
    choices.style.setProperty('--drag', `${Math.max(-step, Math.min(step, px))}px`);
  };

  const release = (direction: number) => {
    touch = undefined;
    delete choices.dataset.dragging;
    choices.style.removeProperty('--drag');
    if (direction) choose(chosen() - direction);
  };

  choices.addEventListener('pointerdown', (event) => {
    step = parseFloat(getComputedStyle(choices).getPropertyValue('--swipe-step'));
    if (event.pointerType !== 'touch' || !step) return;
    const midSlide = parseFloat(getComputedStyle(inputs[chosen()].parentElement!).translate) || 0;
    touch = { startX: event.clientX, midSlide, x: event.clientX, time: event.timeStamp, speed: 0 };
    drag(midSlide);
  });
  choices.addEventListener('pointermove', (event) => {
    if (!touch) return;
    touch.speed = (event.clientX - touch.x) / Math.max(event.timeStamp - touch.time, 1);
    touch.x = event.clientX;
    touch.time = event.timeStamp;
    drag(touch.midSlide + touch.x - touch.startX);
  });
  choices.addEventListener('pointerup', (event) => {
    if (!touch) return;
    const travel = touch.x - touch.startX;
    const flicked = event.timeStamp - touch.time < FLICK_ENDS_AFTER_MS && Math.abs(touch.speed) > FLICK_PX_PER_MS;
    const swiped = Math.abs(travel) > step / 4;
    release(flicked ? Math.sign(touch.speed) : swiped ? Math.sign(travel) : 0);
  });
  choices.addEventListener('pointercancel', () => release(0));
  choices.addEventListener('change', arrange);
  arrange();
}
