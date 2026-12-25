import { hasMdAudioTag } from '../search/audio-md';

const nameCells = 'section.net-pane table.data.virtual tbody td.name';
const hiddenAttribute = 'data-jspider-md-audio';

export function hideAmuleMdAudio(doc: Document, title: string): () => void {
  const reveal = (row: HTMLElement) => {
    row.style.removeProperty('visibility');
    row.removeAttribute(hiddenAttribute);
  };
  const update = () => {
    const inSearch = Boolean(doc.querySelector('form.search-form'));
    for (const cell of doc.querySelectorAll<HTMLTableCellElement>(nameCells)) {
      const row = cell.closest('tr');
      if (!row) continue;
      const names = cell.querySelector<HTMLSelectElement>('select[name="alt_name"]');
      const selectedName = names?.options[names.selectedIndex]?.text;
      if (inSearch && hasMdAudioTag(selectedName ?? cell.textContent ?? '', title)) {
        // The native virtual table uses fixed row heights to compute scroll positions.
        row.style.visibility = 'hidden';
        row.setAttribute(hiddenAttribute, '');
      } else if (row.hasAttribute(hiddenAttribute)) reveal(row);
    }
  };
  const observer = new MutationObserver(update);
  observer.observe(doc.body, { childList: true, subtree: true, characterData: true });
  doc.addEventListener('change', update);
  update();
  return () => {
    observer.disconnect();
    doc.removeEventListener('change', update);
    doc.querySelectorAll<HTMLElement>(`[${hiddenAttribute}]`).forEach(reveal);
  };
}
