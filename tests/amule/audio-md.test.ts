// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { hideAmuleMdAudio } from '../../src/amule/audio-md';

it('updates native search rows as results arrive and restores them when the filter is disabled', async () => {
  document.body.innerHTML = `<form class="search-form"></form>
    <section class="net-pane"><table class="data virtual"><tbody>
      <tr id="normal"><td class="name">House.M.D.S01E02.1080p.AC3</td></tr>
      <tr id="alternate"><td class="name"><select name="alt_name">
        <option>House.M.D.S01E02.1080p.AC3</option>
        <option>House.M.D.S01E02.1080p.MD.AC3</option>
      </select></td></tr>
    </tbody></table></section>`;
  const restore = hideAmuleMdAudio(document, 'House M.D.');
  try {
    const normal = document.querySelector<HTMLTableRowElement>('#normal')!;
    expect(normal.style.visibility).toBe('');
    const alternate = document.querySelector<HTMLSelectElement>('#alternate select')!;
    alternate.selectedIndex = 1;
    alternate.dispatchEvent(new Event('change', { bubbles: true }));
    expect(alternate.closest('tr')!.style.visibility).toBe('hidden');
    document.querySelector('tbody')!.insertAdjacentHTML('beforeend',
      '<tr id="new"><td class="name">House.M.D.S01E02.1080p.ITA.MD.AC3</td></tr>');
    await vi.waitFor(() => expect(document.querySelector<HTMLTableRowElement>('#new')!.style.visibility).toBe('hidden'));
  } finally { restore(); }
  expect(document.querySelector('[data-jspider-md-audio]')).toBeNull();
  expect(document.querySelector<HTMLTableRowElement>('#new')!.style.visibility).toBe('');
});
