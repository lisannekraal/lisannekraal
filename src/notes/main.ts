import '../site/menu';
import { closePanel, followAddress, openPanel } from '../map/panel';

function open(row: HTMLAnchorElement) {
  const article = document.querySelector<HTMLTemplateElement>(`template[data-note-content="${row.dataset.note}"]`)!;
  openPanel(
    { label: 'notes', path: row.pathname, title: article.dataset.title },
    [...article.content.cloneNode(true).childNodes],
    row,
  );
}

document.addEventListener('click', (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  const target = event.target as Element;
  const row = target.closest<HTMLAnchorElement>('a[data-note]');
  if (!row && !target.closest('[data-close-panel]')) return;
  event.preventDefault();
  if (row) open(row);
  else closePanel();
});

followAddress((path) => document.querySelector<HTMLAnchorElement>(`a[data-note][href="${path}"]`)?.click());
