import type { ProwlarrGrabReference, ProwlarrRelease } from './contracts';
import { prowlarrActionIcon } from './icons';
import { saveProwlarrFile } from './local-file';
interface Actions { send(reference: ProwlarrGrabReference): Promise<void>; file(path: string): Promise<Blob> }
interface DownloadState { phase: 'pending' | 'done' | 'error'; message: string }
/** Row actions retain independent state through sorting, filtering and repeated searches. */
export function createProwlarrDownloads(changed: () => void) {
  const states = new Map<string, DownloadState>();
  let connection: { base: string; actions: Actions } | undefined;
  return {
    configure(base: string, actions: Actions) { connection = { base: base.replace(/\/+$/, ''), actions }; },
    clear() { connection = undefined; },
    render(item: ProwlarrRelease, doc: Document): HTMLElement {
      const cell = doc.createElement('td'), context = connection;
      cell.className = 'prowlarr-download';
      const actions = doc.createElement('div'); actions.className = 'prowlarr-row-actions'; cell.append(actions);
      for (const mode of ['client', 'file'] as const) {
        const key = JSON.stringify([context?.base, mode, item.grab?.indexerId, item.grab?.guid, mode === 'file' ? item.downloadPath : '']);
        const state = states.get(key), available = mode === 'client' ? Boolean(item.grab) : Boolean(item.downloadPath);
        const button = doc.createElement('button'), message = doc.createElement('span');
        button.className = mode === 'client' ? 'prowlarr-grab' : 'prowlarr-file secondary'; button.type = 'button';
        button.textContent = state?.phase === 'pending' ? (mode === 'client' ? 'Invio…' : 'Download…')
          : mode === 'client' && state?.phase === 'done' ? 'Inviato al client' : mode === 'client' ? 'Invia al client' : 'Scarica .torrent';
        button.disabled = !context || !available || state?.phase === 'pending' || (mode === 'client' && state?.phase === 'done');
        button.title = !available ? (mode === 'client' ? 'Identificativo non disponibile. Ripeti la ricerca.' : 'File torrent non disponibile per questo risultato.')
          : mode === 'client' ? 'Invia al client configurato in Prowlarr' : 'Salva il file .torrent sul PC, senza inviarlo al client';
        const label = doc.createElement('span'); label.className = 'visually-hidden'; label.textContent = button.textContent;
        button.replaceChildren(prowlarrActionIcon(doc, mode, state?.phase), label);
        button.classList.toggle('is-pending', state?.phase === 'pending');
        if (state?.phase === 'pending' || state?.phase === 'done') button.title = (mode === 'file' && state.phase === 'done' ? 'Download avviato. Scarica di nuovo il .torrent' : label.textContent) ?? '';
        button.setAttribute('aria-label', label.textContent + ': ' + item.title);
        message.className = 'prowlarr-download-message'; message.setAttribute('role', 'status'); message.textContent = state?.message ?? '';
        message.classList.add(state?.phase === 'error' ? 'failed' : 'visually-hidden');
        button.addEventListener('click', () => {
          const current = states.get(key);
          if (!context || !available || current?.phase === 'pending' || (mode === 'client' && current?.phase === 'done')) return;
          states.set(key, { phase: 'pending', message: '' }); changed();
          void (async () => {
            try {
              if (mode === 'client') await context.actions.send(item.grab!);
              else saveProwlarrFile(await context.actions.file(item.downloadPath!), item.title, doc);
              states.set(key, { phase: 'done', message: mode === 'file' ? 'Download avviato' : '' });
            } catch (cause) { states.set(key, { phase: 'error', message: cause instanceof Error ? cause.message : 'Operazione Prowlarr non riuscita.' }); }
            changed();
          })();
        });
        actions.append(button); cell.append(message);
      }
      return cell;
    },
  };
}
