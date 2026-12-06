import config from './config.json';
import { captchaUrl, normalizeKeeplinksUrl, protectedForm, readKeeplinksLinks,
  type KeeplinksAction, type KeeplinksAgentResult } from './protocol';

export class KeeplinksAgent {
  private current: Document;
  constructor(
    private readonly containerUrl: string,
    document: Document,
    private readonly request: typeof fetch = (input, init) => globalThis.fetch(input, init),
  ) {
    if (normalizeKeeplinksUrl(containerUrl) !== containerUrl) throw new Error('Contenitore Keeplinks non valido.');
    this.current = document;
  }

  private async readResponse(response: Response, phase: string): Promise<void> {
    if (!response.ok) throw new Error('Keeplinks · ' + phase + ': HTTP ' + response.status);
    const html = await response.text();
    if (new TextEncoder().encode(html).length > config.maxHtmlBytes) throw new Error('Risposta Keeplinks troppo grande.');
    this.current = new DOMParser().parseFromString(html, 'text/html');
  }

  private async verifyContainer(): Promise<void> {
    const response = await this.request(this.containerUrl, {
      method: 'GET', credentials: 'include', redirect: 'error', cache: 'no-store',
      signal: AbortSignal.timeout(config.timeoutMs),
    });
    await this.readResponse(response, 'Verifica contenitore');
  }

  private async post(form: HTMLFormElement, code?: string): Promise<void> {
    const phase = code === undefined ? 'Proceed' : 'Conferma codice';
    const body = new FormData(form);
    if (code !== undefined) body.set('captcha_cool', code);
    let response: Response;
    try {
      response = await this.request(this.containerUrl, {
        method: 'POST', credentials: 'include', redirect: 'manual', body,
        signal: AbortSignal.timeout(config.timeoutMs),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Richiesta non riuscita';
      try {
        await this.verifyContainer();
        if (readKeeplinksLinks(this.current).length || this.current.querySelector('input[name="captcha_cool"]')) return;
      } catch (verificationError) {
        throw new Error('Keeplinks · ' + phase + ': ' + message + '. Verifica GET: '
          + (verificationError instanceof Error ? verificationError.message : 'non riuscita'));
      }
      throw new Error('Keeplinks · ' + phase + ': ' + message + '. Nessun nuovo invio automatico.');
    }
    if (response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400)) {
      await this.verifyContainer();
      return;
    }
    await this.readResponse(response, phase);
  }

  private async challenge(message: string): Promise<KeeplinksAgentResult> {
    let response: Response;
    try {
      response = await this.request(captchaUrl(this.current, this.containerUrl), {
        credentials: 'include', redirect: 'error', cache: 'no-store',
        signal: AbortSignal.timeout(config.timeoutMs),
      });
    } catch (error) {
      throw new Error('Keeplinks · Immagine CAPTCHA: ' + (error instanceof Error ? error.message : 'richiesta non riuscita'));
    }
    if (!response.ok) throw new Error('Immagine CAPTCHA non disponibile: HTTP ' + response.status);
    const blob = await response.blob();
    if (!/^image\/(?:png|jpeg|gif|webp)$/i.test(blob.type) || blob.size > config.maxImageBytes) {
      throw new Error('Immagine CAPTCHA non valida.');
    }
    const image = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Immagine CAPTCHA non leggibile.'));
      reader.readAsDataURL(blob);
    });
    return { state: 'captcha', image, message };
  }

  async run(action: KeeplinksAction, code?: string): Promise<KeeplinksAgentResult> {
    let links = readKeeplinksLinks(this.current);
    if (links.length) return { state: 'ready', links };
    let form = protectedForm(this.current, this.containerUrl);
    if (action === 'prepare' && form.querySelector('input[name="showpageval"][value="1"]')) {
      await this.post(form);
      links = readKeeplinksLinks(this.current);
      if (links.length) return { state: 'ready', links };
      form = protectedForm(this.current, this.containerUrl);
    }
    if (action === 'submit') {
      if (!code?.trim() || code.length > 64) throw new Error('Inserisci il codice CAPTCHA.');
      if (!form.querySelector('input[name="captcha_cool"]')) {
        throw new Error('CAPTCHA scaduto: premi Sblocca per ricominciare.');
      }
      await this.post(form, code.trim());
      links = readKeeplinksLinks(this.current);
      if (links.length) return { state: 'ready', links };
      return this.challenge('Codice non accettato o scaduto. Riprova con la nuova immagine.');
    }
    return this.challenge('Trascrivi il codice. La rigenerazione sostituisce quello precedente.');
  }
}
