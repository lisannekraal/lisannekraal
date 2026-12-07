import { emailAddress } from './contact';

const menuToggle = document.getElementById('menu-toggle')!;

export const setMenu = (open: boolean) => {
  document.documentElement.dataset.menu = open ? 'open' : 'closed';
  menuToggle.setAttribute('aria-expanded', String(open));
};

menuToggle.addEventListener('click', () => setMenu(document.documentElement.dataset.menu !== 'open'));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setMenu(false);
});
setMenu(false);

for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-mail]')) link.href = `mailto:${emailAddress()}`;
