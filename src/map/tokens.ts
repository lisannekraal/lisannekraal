import { node } from './helpers';

/** Reads a CSS custom property set in style.css, as written there. For fonts and numbers. */
export function token(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// The tones are written as light-dark(light, dark). The browser only settles that on a real
// property, so a hidden element takes the token as its colour and the result is read back.
let probe: HTMLElement | undefined;

/** A colour token resolved for the current scheme, as rgb(), for the map and the canvas. */
export function colour(name: string) {
  if (!probe) {
    probe = node('span');
    probe.hidden = true;
    document.documentElement.append(probe);
  }
  probe.style.color = `var(${name})`;
  return getComputedStyle(probe).color;
}
