import { handleSearchContent } from '../search/content-transport';
import type { ArticleAdapter } from '../sites/contracts';
import { resolveArticleModule } from '../sites/registry';
import { createOverlayController } from './overlay';

type Message = Parameters<typeof handleSearchContent>[0] & {
  target?: string;
  width?: number;
  view?: 'log' | 'settings';
};

const overlay = createOverlayController(
  document,
  (path) => chrome.runtime.getURL(path),
  {
    get: (key) => chrome.storage.local.get(key),
    set: (items) => chrome.storage.local.set(items),
  },
);

if (resolveContentArticle(location.href)) overlay.mountHandle();

async function handle(message: Message): Promise<unknown> {
  if (message.action?.startsWith('search.')) return handleSearchContent(message, location.origin);
  const adapter = resolveContentArticle(location.href);
  if (!adapter) throw new Error('Questa pagina non è supportata da JSpider.');
  if (message.action === 'overlay.toggle') return overlay.toggle();
  if (message.action === 'overlay.reload') return overlay.reload();
  if (message.action === 'overlay.open') return overlay.open({
    ...(message.view === 'log' || message.view === 'settings' ? { view: message.view } : {}),
    ...(typeof message.width === 'number' ? { width: message.width } : {}),
  });
  if (message.action === 'overlay.status') return overlay.status();
  if (message.action === 'overlay.resize') return overlay.resize(Number(message.width));
  if (message.action === 'snapshot' || message.action === 'refresh') {
    return adapter.loadPage ? adapter.loadPage(document, location.href) : adapter.readPage(document, location.href);
  }
  if (message.action === 'thank') {
    if (!adapter.thankSelected) throw new Error('Il sito non supporta il ringraziamento da JSpider.');
    return adapter.thankSelected(document, location.href, message.variantKeys ?? []);
  }
  throw new Error('Azione pagina non supportata.');
}

export function resolveContentArticle(url: string): ArticleAdapter | null {
  return resolveArticleModule(url)?.article ?? null;
}

chrome.runtime.onMessage.addListener((message: Message, _sender, sendResponse) => {
  if (message.target !== 'content') return undefined;
  void handle(message).then(
    (data) => sendResponse({ ok: true, data }),
    (reason) => sendResponse({
      ok: false,
      error: { message: reason instanceof Error ? reason.message : 'Operazione pagina non riuscita.' },
    }),
  );
  return true;
});

