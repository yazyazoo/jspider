import { ConfigFileRepository, linkConfigFile, type WritableConfigFile } from './background/config-file';
import { settingsSummary } from './background/settings';

interface FilePickerWindow extends Window {
  showOpenFilePicker(options: {
    multiple: false;
    types: Array<{ description: string; accept: Record<string, string[]> }>;
  }): Promise<WritableConfigFile[]>;
}
const button = document.getElementById('choose-config') as HTMLButtonElement;
const confirm = document.getElementById('confirm-existing-config') as HTMLButtonElement;
const state = document.getElementById('config-state')!;
const form = document.getElementById('config-link-form')!;
let existingHandle: WritableConfigFile | null = null;

function busy(value: boolean): void {
  button.disabled = value;
  confirm.disabled = value;
}
function showError(reason: unknown): void {
  state.textContent = reason instanceof DOMException && reason.name === 'AbortError'
    ? 'Selezione annullata. Nessuna modifica.'
    : reason instanceof Error ? reason.message : 'File non collegato.';
}
async function complete(handle: WritableConfigFile): Promise<void> {
  await linkConfigFile(handle);
  await settingsSummary();
  form.hidden = true;
  document.getElementById('config-linked')!.hidden = false;
}
button.addEventListener('click', () => {
  void (async () => {
    try {
      // Open the picker immediately inside the user gesture, before any awaits.
      const selection = (window as unknown as FilePickerWindow).showOpenFilePicker({
        multiple: false, types: [{ description: 'Configurazione JSpider', accept: { 'application/json': ['.json'] } }],
      });
      busy(true);
      const [handle] = await selection;
      if (handle) await complete(handle);
    } catch (reason) { showError(reason); }
    finally { busy(false); }
  })();
});
confirm.addEventListener('click', () => {
  if (!existingHandle) return;
  busy(true);
  void complete(existingHandle).catch(showError).finally(() => busy(false));
});
void new ConfigFileRepository().load().then(handle => {
  if (!handle || form.hidden) return;
  existingHandle = handle;
  (document.getElementById('existing-config-name') as HTMLInputElement).value = handle.name;
  document.getElementById('existing-config')!.hidden = false;
  confirm.hidden = false;
  state.textContent = 'Conferma il file già collegato senza riaprire il selettore, oppure scegli un altro config.local.json.';
}).catch(showError);
