import { KeeplinksAgent } from './agent';
import { normalizeKeeplinksUrl, type KeeplinksAction } from './protocol';

const url = normalizeKeeplinksUrl(location.href);
if (url) {
  const agent = new KeeplinksAgent(url, document);
  let pending: Promise<unknown> = Promise.resolve();
  chrome.runtime.onMessage.addListener((message, _sender, respond) => {
    if (message.target !== 'keeplinks') return undefined;
    if (message.action === 'ping') { respond({ ok: true }); return undefined; }
    if (!['prepare', 'refresh', 'submit'].includes(message.action)) return undefined;
    const execute = async () => {
      if (normalizeKeeplinksUrl(location.href) !== url) throw new Error('La scheda Keeplinks è cambiata.');
      return agent.run(message.action as KeeplinksAction, message.code);
    };
    pending = pending.catch(() => undefined).then(execute);
    void pending.then(
      data => respond({ ok: true, data }),
      error => respond({ ok: false, error: { message: error instanceof Error ? error.message : 'Sblocco Keeplinks non riuscito.' } }),
    );
    return true;
  });
}
