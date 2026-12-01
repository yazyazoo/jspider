// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import markup from '../../src/log-directory/log-directory.html?raw';
const mocks = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn(), publish: vi.fn(), settings: vi.fn(), picker: vi.fn() }));
vi.mock('../../src/background/log-directory', () => ({ LogDirectoryRepository: class { load=mocks.load; save=mocks.save; } }));
beforeEach(() => {
  vi.resetModules(); vi.resetAllMocks();
  document.documentElement.innerHTML=markup;
  mocks.load.mockResolvedValue(null);
  mocks.settings.mockResolvedValue({ok:true,data:{logDirectoryConfig:'C:/JSpider/log'}});
  Object.defineProperty(window,'showDirectoryPicker',{value:mocks.picker,configurable:true});
  vi.stubGlobal('chrome',{runtime:{sendMessage:mocks.settings},storage:{local:{set:mocks.publish}}});
});
afterEach(() => vi.unstubAllGlobals());
function expectSuccess() {
  expect(document.getElementById('directory-form')?.hidden).toBe(true);
  const success=document.getElementById('directory-linked')!;
  expect(success.hidden).toBe(false);
  expect(success.querySelector('h1')?.textContent).toBe('Collegata');
  expect(success.textContent).toContain('Chiudi questa pagina e torna a JSpider.');
  expect(success.textContent).toContain("C:\\JSpider\\log");
}
it('shows success after selecting and saving a new directory',async () => {
  mocks.picker.mockResolvedValue({name:'log'});
  await import('../../src/log-directory/index');
  const choose=document.getElementById('choose-directory') as HTMLButtonElement;
  await vi.waitFor(() => expect(choose.disabled).toBe(false));
  choose.click();
  await vi.waitFor(expectSuccess);
  expect(mocks.save).toHaveBeenCalledOnce();
  expect(mocks.publish).toHaveBeenCalledOnce();
});
it('confirms the saved directory without reopening the picker',async () => {
  const request=vi.fn().mockResolvedValue('granted');
  mocks.load.mockResolvedValue({name:'log',queryPermission:vi.fn().mockResolvedValue('prompt'),requestPermission:request});
  await import('../../src/log-directory/index');
  const confirm=document.getElementById('confirm-existing-directory') as HTMLButtonElement;
  await vi.waitFor(() => expect(confirm.hidden).toBe(false));
  confirm.click();
  await vi.waitFor(expectSuccess);
  expect(request).toHaveBeenCalledOnce();
  expect(mocks.picker).not.toHaveBeenCalled();
});
it('shows success when the saved directory already has permission',async () => {
  mocks.load.mockResolvedValue({name:'log',queryPermission:vi.fn().mockResolvedValue('granted')});
  await import('../../src/log-directory/index');
  await vi.waitFor(expectSuccess);
  expect(mocks.picker).not.toHaveBeenCalled();
});
it('keeps the form available when permission is denied',async () => {
  mocks.load.mockResolvedValue({name:'log',queryPermission:vi.fn().mockResolvedValue('prompt'),requestPermission:vi.fn().mockResolvedValue('denied')});
  await import('../../src/log-directory/index');
  const confirm=document.getElementById('confirm-existing-directory') as HTMLButtonElement;
  await vi.waitFor(() => expect(confirm.hidden).toBe(false));
  confirm.click();
  await vi.waitFor(() => expect(document.getElementById('directory-state')?.textContent).toContain('non concesso'));
  expect(document.getElementById('directory-linked')?.hidden).toBe(true);
  expect(document.getElementById('directory-form')?.hidden).toBe(false);
  expect(confirm.disabled).toBe(false);
});
