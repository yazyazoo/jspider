import type { ReleaseVariant } from '../domain/models';
import { normalizeArchiveUrl } from '../domain/archive-links';
import type { KeeplinksResult } from '../collectors/keeplinks/protocol';
import type { FilecryptResult } from '../collectors/filecrypt/protocol';
import type { ControlcResult } from '../collectors/controlc/protocol';
import filecryptConfig from '../collectors/filecrypt/config.json';
import { resolveCollector, type CollectorId } from '../collectors/registry';
import { normalizeFollowSourceUrl, type FollowDeliveryPath } from '../domain/tcs-follow-sources';

type CollectorResult = KeeplinksResult | FilecryptResult | ControlcResult;
interface Challenge { busy: boolean; waiting: boolean; image: string; code: string; message: string; error: boolean }
interface Entry { identity: string; variantKey: string; url: string; provider: CollectorId; challenge: Challenge }
interface Dependencies {
  request(action: string, data: Record<string, unknown>): Promise<CollectorResult | null>;
  redraw(): void;
  isActive(identity: string, variantKey: string): boolean;
  hasUsableDirectLinks?(variant:ReleaseVariant):boolean;
  resolved(identity: string, variantKey: string, url: string, links: string[], path: FollowDeliveryPath): void;
}
const labels: Record<CollectorId, string> = { keeplinks: 'Keeplinks', filecrypt: 'Filecrypt', controlc: 'ControlC' };

export class CollectorUnlockController {
  private entries = new Map<string, Entry>();
  private completed = new Map<string, { identity: string; variantKey: string; provider: CollectorId; links: string[]; path: FollowDeliveryPath }>();
  private polling = new Map<string, ReturnType<typeof setTimeout>>();
  constructor(private readonly dependencies: Dependencies) {}
  private key(identity: string, variantKey: string, url: string): string { return JSON.stringify([identity, variantKey, url]); }
  private stopPolling(key: string): void {
    const timer = this.polling.get(key);
    if (timer !== undefined) clearTimeout(timer);
    this.polling.delete(key);
  }

  synchronize(identity: string, selected: ReadonlySet<string>): void {
    for (const [key, result] of this.completed) if (result.identity !== identity) this.completed.delete(key);
    for (const [key, entry] of this.entries) {
      if (entry.identity === identity && selected.has(entry.variantKey)) continue;
      this.stopPolling(key);
      this.entries.delete(key);
      void this.dependencies.request(entry.provider + '.cancel', { url: entry.url }).catch(() => undefined);
    }
  }
  busy(): boolean { return [...this.entries.values()].some(entry => entry.challenge.busy || entry.challenge.waiting); }

  resolvedDeliveryPath(identity: string, variantKey: string, submittedLinks: readonly string[]): FollowDeliveryPath | null {
    const submitted = new Set(submittedLinks.map(normalizeArchiveUrl).filter((url): url is string => url !== null));
    const result = [...this.completed.values()].find(candidate => candidate.identity === identity
      && candidate.variantKey === variantKey && candidate.links.some(link => submitted.has(link)));
    if (result?.provider === 'controlc') {
      throw new Error('ControlC non è ancora supportato da TCS Follow remoto.');
    }
    return result ? {...result.path} : null;
  }

  private async run(entry: Entry, action: 'prepare' | 'refresh' | 'submit' | 'check' | 'focus'): Promise<void> {
    if (entry.challenge.busy || !this.dependencies.isActive(entry.identity, entry.variantKey)) return;
    const key = this.key(entry.identity, entry.variantKey, entry.url);
    this.stopPolling(key);
    entry.challenge.busy = true;
    entry.challenge.error = false;
    this.dependencies.redraw();
    try {
      const result = await this.dependencies.request(entry.provider + '.' + action, {
        url: entry.url, ...(action === 'submit' ? { code: entry.challenge.code } : {}),
      });
      if (this.entries.get(key) !== entry) return;
      if (!this.dependencies.isActive(entry.identity, entry.variantKey)) {
        this.stopPolling(key);
        this.entries.delete(key);
        if (result && result.state !== 'ready') {
          void this.dependencies.request(entry.provider + '.cancel', { url: entry.url }).catch(() => undefined);
        }
        return;
      }
      if (result?.state === 'ready') {
        const links = [...new Set(result.links.map(normalizeArchiveUrl).filter((url): url is string => url !== null))];
        if (!links.length) throw new Error('Il contenitore non contiene link Filestore o Terabytez supportati.');
        if (typeof result.entryUrl !== 'string' || typeof result.lastUnlockedUrl !== 'string') {
          throw new Error('Risposta del contenitore senza provenienza riutilizzabile.');
        }
        const path: FollowDeliveryPath = entry.provider === 'controlc'
          ? {type: 'direct', entryUrl: normalizeFollowSourceUrl(entry.identity), lastUnlockedUrl: normalizeFollowSourceUrl(entry.identity)}
          : {
            type: entry.provider,
            entryUrl: normalizeFollowSourceUrl(result.entryUrl),
            lastUnlockedUrl: normalizeFollowSourceUrl(result.lastUnlockedUrl),
          };
        this.entries.delete(key);
        this.completed.set(key, { identity: entry.identity, variantKey: entry.variantKey, provider: entry.provider, links, path });
        this.dependencies.resolved(entry.identity, entry.variantKey, entry.url, links, path);
      } else if (result?.state === 'captcha') {
        entry.challenge.waiting = false;
        entry.challenge.image = result.image;
        entry.challenge.code = '';
        entry.challenge.message = result.message;
      } else if (result?.state === 'waiting' && entry.provider === 'filecrypt') {
        entry.challenge.waiting = true;
        entry.challenge.message = result.message;
      } else throw new Error('Risposta del contenitore non valida.');
    } catch (error) {
      if (this.entries.get(key) === entry) {
        Object.assign(entry.challenge, {
          message: error instanceof Error ? error.message : 'Sblocco non riuscito.',
          error: true, waiting: false, image: '', code: '',
        });
      }
    } finally {
      entry.challenge.busy = false;
      this.dependencies.redraw();
      if (this.entries.get(key) === entry && entry.challenge.waiting && !entry.challenge.error
        && this.dependencies.isActive(entry.identity, entry.variantKey)) {
        this.polling.set(key, setTimeout(() => {
          this.polling.delete(key);
          void this.run(entry, 'check');
        }, filecryptConfig.pollMs));
      }
    }
  }

  render(card: HTMLElement, identity: string, variant: ReleaseVariant, selected: boolean): void {
    const document = card.ownerDocument;
    const available = new Set(variant.links ?? []);
    for (const provider of ['keeplinks', 'filecrypt', 'controlc'] as const) {
      const recovered = [...new Set([...this.completed.values()]
        .filter(result => result.identity === identity && result.variantKey === variant.key
          && result.provider === provider && result.links.every(link => available.has(link)))
        .flatMap(result => result.links))];
      if (!recovered.length) continue;
      const notice = document.createElement('p');
      notice.className = 'collector-unlock-result small';
      notice.setAttribute('role', 'status');
      notice.textContent = labels[provider] + ' sbloccato: ' + recovered.length + ' link recuperat'
        + (recovered.length === 1 ? 'o' : 'i') + '. Nessun invio a JD o TaskFlow.';
      card.append(notice);
    }
    const recoveredAny=[...this.completed.values()].some(result=>result.identity===identity&&result.variantKey===variant.key);
    if(this.dependencies.hasUsableDirectLinks?.(variant)&&!recoveredAny){
      for(const [key,entry] of this.entries){
        if(entry.identity!==identity||entry.variantKey!==variant.key)continue;
        this.stopPolling(key);this.entries.delete(key);
        void this.dependencies.request(entry.provider+'.cancel',{url:entry.url}).catch(()=>undefined);
      }
      return;
    }
    const collectors = [...new Map((variant.collectors ?? []).flatMap(value => {
      const collector = resolveCollector(value);
      return collector ? [[collector.url, collector] as const] : [];
    })).values()];
    for (const [index, collector] of collectors.entries()) {
      const { url, id: provider, label } = collector;
      const key = this.key(identity, variant.key, url);
      const entry = this.entries.get(key);
      const box = document.createElement('div');
      box.className = 'collector-unlock';
      const title = document.createElement('strong');
      title.textContent = label + (collectors.length > 1 ? ' · contenitore ' + (index + 1) : '');
      box.append(title);
      if (!entry) {
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'secondary';
        button.textContent = provider === 'controlc' ? 'Leggi ControlC' : 'Sblocca ' + label;
        button.disabled = !selected || !this.dependencies.isActive(identity, variant.key);
        button.title = provider === 'controlc'
          ? 'Legge i link pubblici dalla pagina ControlC; nessun invio a JD o TaskFlow.'
          : provider === 'keeplinks'
          ? 'Apre una scheda di appoggio in secondo piano. Il CAPTCHA si compila qui; nessun invio a JD o TaskFlow.'
          : 'Apre la verifica nella pagina Filecrypt. Completa il checkbox: i link torneranno automaticamente a questa versione.';
        button.addEventListener('click', () => {
          if (!this.dependencies.isActive(identity, variant.key)) return;
          const created: Entry = { identity, variantKey: variant.key, url, provider,
            challenge: { busy: false, waiting: false, image: '', code: '', message: '', error: false } };
          this.entries.set(key, created);
          void this.run(created, 'prepare');
        });
        box.append(button);
      } else {
        const state = entry.challenge;
        box.setAttribute('aria-busy', String(state.busy));
        const message = document.createElement('p');
        message.className = 'small' + (state.error ? ' collector-error' : '');
        message.setAttribute('role', 'status');
        message.textContent = state.busy ? 'Lettura ' + label + ' in corso…' : state.message;
        box.append(message);
        if (state.waiting) {
          const focus = document.createElement('button');
          focus.type = 'button'; focus.className = 'secondary'; focus.textContent = 'Apri verifica Filecrypt';
          focus.disabled = state.busy;
          focus.addEventListener('click', () => void this.run(entry, 'focus'));
          box.append(focus);
        } else if (state.image) {
          const image = document.createElement('img');
          image.className = 'collector-captcha'; image.src = state.image;
          image.alt = 'Codice CAPTCHA Keeplinks da trascrivere';
          const form = document.createElement('form'); form.className = 'collector-captcha-form';
          const inputLabel = document.createElement('label'); inputLabel.textContent = 'Codice CAPTCHA';
          const input = document.createElement('input');
          input.type = 'text'; input.autocomplete = 'off'; input.spellcheck = false;
          input.maxLength = 64; input.value = state.code; input.required = true; input.disabled = state.busy;
          input.addEventListener('input', () => { state.code = input.value; });
          inputLabel.append(input);
          const submit = document.createElement('button');
          submit.type = 'submit'; submit.textContent = 'Conferma codice'; submit.disabled = state.busy;
          const refresh = document.createElement('button');
          refresh.type = 'button'; refresh.className = 'secondary'; refresh.textContent = 'Rigenera'; refresh.disabled = state.busy;
          refresh.addEventListener('click', () => void this.run(entry, 'refresh'));
          form.addEventListener('submit', event => {
            event.preventDefault();
            if (state.code.trim()) void this.run(entry, 'submit');
          });
          form.append(inputLabel, submit, refresh); box.append(image, form);
        } else if (!state.busy) {
          const retry = document.createElement('button');
          retry.type = 'button'; retry.className = 'secondary'; retry.textContent = 'Riprova sblocco';
          retry.addEventListener('click', () => void this.run(entry, 'prepare'));
          box.append(retry);
        }
      }
      card.append(box);
    }
  }
}
