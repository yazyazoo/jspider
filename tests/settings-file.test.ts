// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import markup from '../src/settings-file.html?raw';
const mocks = vi.hoisted(() => ({ link: vi.fn(), summary: vi.fn(), load: vi.fn() }));
vi.mock('../src/background/config-file', () => ({ linkConfigFile: mocks.link, ConfigFileRepository: class { load = mocks.load; } }));
vi.mock('../src/background/settings', () => ({ settingsSummary: mocks.summary }));
beforeEach(() => {
  vi.resetModules(); vi.resetAllMocks(); mocks.load.mockResolvedValue(null);
  document.documentElement.innerHTML = markup;
});
async function open(picker: ReturnType<typeof vi.fn>) {
  Object.defineProperty(window, 'showOpenFilePicker', { value: picker, configurable: true });
  await import('../src/settings-file');
  const button = document.getElementById('choose-config') as HTMLButtonElement;
  button.click();
  expect(picker).toHaveBeenCalledOnce();
  return button;
}
it('replaces setup with a clear success confirmation after linking and synchronizing', async () => {
  let finish!: () => void;
  mocks.summary.mockReturnValue(new Promise<void>(resolve => { finish = resolve; }));
  await open(vi.fn().mockResolvedValue([{ name: 'config.local.json' }]));
  await vi.waitFor(() => expect(mocks.summary).toHaveBeenCalledOnce());
  expect(document.getElementById('config-linked')?.hidden).toBe(true);
  finish();
  await vi.waitFor(() => expect(document.getElementById('config-link-form')?.hidden).toBe(true));
  const success = document.getElementById('config-linked')!;
  expect(success.hidden).toBe(false);
  expect(success.querySelector('h1')?.textContent).toBe('Collegato');
  expect(success.querySelector('.link-success-check')?.textContent).toBe('✓');
  expect(success.textContent).toContain('Chiudi questa pagina e torna a JSpider.');
});
it('keeps the picker available after cancellation', async () => {
  const button = await open(vi.fn().mockRejectedValue(new DOMException('cancel', 'AbortError')));
  await vi.waitFor(() => expect(document.getElementById('config-state')?.textContent).toContain('Selezione annullata'));
  expect(button.disabled).toBe(false);
  expect(document.getElementById('config-link-form')?.hidden).toBe(false);
  expect(document.getElementById('config-linked')?.hidden).toBe(true);
});
it('does not claim success if synchronization fails', async () => {
  mocks.summary.mockRejectedValue(new Error('Sincronizzazione non riuscita'));
  const button = await open(vi.fn().mockResolvedValue([{ name: 'config.local.json' }]));
  await vi.waitFor(() => expect(document.getElementById('config-state')?.textContent).toContain('Sincronizzazione non riuscita'));
  expect(button.disabled).toBe(false);
  expect(document.getElementById('config-link-form')?.hidden).toBe(false);
  expect(document.getElementById('config-linked')?.hidden).toBe(true);
});

it('offers the saved config and confirms it without opening a file picker', async () => {
  const handle = { name: 'config.local.json' };
  mocks.load.mockResolvedValue(handle);
  const picker = vi.fn();
  Object.defineProperty(window, 'showOpenFilePicker', { value: picker, configurable: true });
  await import('../src/settings-file');
  const confirm = document.getElementById('confirm-existing-config') as HTMLButtonElement;
  await vi.waitFor(() => expect(confirm?.hidden).toBe(false));
  expect((document.getElementById('existing-config-name') as HTMLInputElement).value).toBe('config.local.json');
  expect(mocks.link).not.toHaveBeenCalled();
  confirm.click();
  await vi.waitFor(() => expect(document.getElementById('config-linked')?.hidden).toBe(false));
  expect(mocks.link).toHaveBeenCalledWith(handle);
  expect(mocks.summary).toHaveBeenCalledOnce();
  expect(picker).not.toHaveBeenCalled();
});
it('does not offer an existing config when none has been saved', async () => {
  await import('../src/settings-file');
  await vi.waitFor(() => expect(mocks.load).toHaveBeenCalledOnce());
  expect(document.getElementById('existing-config')?.hidden).toBe(true);
});
it('keeps confirmation and file selection available when the saved file cannot be authorized', async () => {
  mocks.load.mockResolvedValue({ name: 'config.local.json' });
  mocks.link.mockRejectedValue(new Error('Permesso di scrittura sul file non concesso.'));
  await import('../src/settings-file');
  const confirm = document.getElementById('confirm-existing-config') as HTMLButtonElement;
  await vi.waitFor(() => expect(confirm?.hidden).toBe(false));
  confirm.click();
  await vi.waitFor(() => expect(document.getElementById('config-state')?.textContent).toContain('non concesso'));
  expect(confirm.disabled).toBe(false);
  expect((document.getElementById('choose-config') as HTMLButtonElement).disabled).toBe(false);
  expect(document.getElementById('config-linked')?.hidden).toBe(true);
  expect(mocks.summary).not.toHaveBeenCalled();
});
