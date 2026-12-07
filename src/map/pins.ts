import { Marker, type MapLibreMap } from 'maplibre-gl';
import { projectContent, projects, type Pin } from './content';
import { node } from './helpers';
import { openPanel, showBeside, uncover } from './panel';

export function addPins(map: MapLibreMap) {
  const index = document.getElementById('project-index')!;

  const open = (pin: Pin, from: HTMLElement) => {
    openPanel(
      { label: pin.title, pin: pin.id, status: pin.status, path: `/projects/${pin.id}`, title: pin.title },
      projectContent(pin),
      from,
      () => uncover(map),
    );
    showBeside(map, { center: pin.coordinates as [number, number] });
  };

  for (const pin of projects) {
    const button = node('button', 'pin', node('span', 'pin-label', pin.title));
    button.type = 'button';
    button.dataset.pin = pin.id;
    button.dataset.status = pin.status;

    button.addEventListener('click', () => open(pin, button));

    new Marker({ element: markerFor(button) }).setLngLat(pin.coordinates as [number, number]).addTo(map);

    const entry = node(
      'button',
      'project-link',
      node('span', 'project-title', pin.title),
      node('span', 'project-meta', `${pin.status} · ${pin.area}`),
    );
    entry.type = 'button';
    entry.dataset.pin = pin.id;
    entry.dataset.status = pin.status;
    entry.addEventListener('click', () => open(pin, entry));
    index.append(node('li', '', entry));
  }
}

/**
 * MapLibre positions a marker by writing `transform` on its element. Wrapping the
 * button keeps that off the button, so we can style it
 */
export function markerFor(button: HTMLElement) {
  return node('div', 'marker', button);
}
