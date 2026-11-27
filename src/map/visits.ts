// Counts this page load and shows the total in the marquee
export async function addVisitCount() {
  try {
    const response = await fetch('/api/visits', { method: 'POST' });
    if (!response.ok) return;
    const { count } = (await response.json()) as { count: number };
    for (const el of document.querySelectorAll('.visit-count')) el.textContent = String(count);
    for (const el of document.querySelectorAll<HTMLElement>('.visits')) el.hidden = false;
  } catch {
    // Offline or server down
  }
}
