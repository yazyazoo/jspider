// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import markup from '../../src/sidebar/sidebar.html?raw';
import { initializeSettingsPanel, renderConfigFileLink } from '../../src/sidebar/settings-panel';
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; });
function setup() {
  document.documentElement.innerHTML = markup;
  const panel = document.getElementById('settings-panel')!;
  const opener = document.getElementById('settings-button') as HTMLButtonElement;
  const close = document.getElementById('settings-close') as HTMLButtonElement;
  const background = [document.querySelector('body > header')!, document.querySelector('body > main')!] as HTMLElement[];
  dispose = initializeSettingsPanel({ panel, opener, close, background });
  return { panel, opener, close, background };
}
describe('full-size settings panel', () => {
  it('distinguishes an already linked config from the action to choose a different file', () => {
    const { panel } = setup();
    const state = panel.querySelector<HTMLElement>('#config-file-state')!;
    const link = panel.querySelector<HTMLButtonElement>('#link-config')!;
    renderConfigFileLink(true, panel);
    expect(state.textContent).toBe('Collegato · config.local.json');
    expect(state.classList.contains('connected')).toBe(true);
    expect(link.textContent).toBe('Cambia file');
    renderConfigFileLink(false, panel);
    expect(state.classList.contains('connected')).toBe(false);
    expect(state.textContent).toContain('File non collegato');
    expect(link.textContent).toBe('Collega config.local.json');
  });

  it('groups application credentials in a modal outside the background header', () => {
    const { panel } = setup();
    expect(panel.parentElement).toBe(document.body);
    expect(panel.getAttribute('aria-modal')).toBe('true');
    for (const id of ['config','taskflow','seerr','prowlarr','amule','tmdb','omdb','mdblist','emby','logs']) {
      expect(panel.querySelector('#settings-' + id)).not.toBeNull();
      expect(panel.querySelector('[data-settings-jump="settings-' + id + '"]')).not.toBeNull();
    }
    const key = panel.querySelector<HTMLInputElement>('#prowlarr-api-key')!;
    expect(key.type).toBe('text');
    expect(panel.querySelector<HTMLInputElement>('#amule-password')?.type).toBe('text');
    expect(panel.querySelector<HTMLInputElement>('#amule-url')?.type).toBe('url');
    expect(panel.querySelector<HTMLInputElement>('#prowlarr-url')?.type).toBe('url');
    expect(panel.querySelector<HTMLInputElement>('#seerr-url')?.type).toBe('url');
    expect(panel.querySelector<HTMLInputElement>('#seerr-api-key')).not.toBeNull();
    expect(panel.querySelector<HTMLInputElement>('#tcs-follow-token')?.type).toBe('password');
    expect(panel.querySelector<HTMLInputElement>('#tcs-follow-url')?.type).toBe('url');
    expect(panel.querySelector<HTMLInputElement>('#tcs-follow-collaborator')).not.toBeNull();
    expect(panel.querySelector<HTMLButtonElement>('#settings-save')?.getAttribute('form')).toBe('settings-form');
  });
  it('covers the home without rebuilding it, closes with Back/Escape and restores focus', () => {
    const { panel, opener, close, background } = setup();
    const title = document.getElementById('title') as HTMLInputElement;
    title.value = 'Keep this selection';
    opener.focus(); opener.click();
    expect(panel.hidden).toBe(false);
    expect(opener.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(close);
    expect(background.every(node => node.hasAttribute('inert'))).toBe(true);
    close.click();
    expect(panel.hidden).toBe(true); expect(document.activeElement).toBe(opener);
    expect(background.every(node => !node.hasAttribute('inert'))).toBe(true);
    opener.click(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(panel.hidden).toBe(true); expect(title.value).toBe('Keep this selection');
    expect(document.body.classList.contains('settings-open')).toBe(false);
  });
  it('keeps keyboard focus inside the visible settings panel', () => {
    const { panel, opener, close } = setup(); opener.click();
    const last = panel.querySelector<HTMLButtonElement>('#settings-save')!;
    last.focus(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(close);
    close.focus(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(last);
  });
});
