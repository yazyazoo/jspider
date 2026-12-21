import { resolveArticleModule } from '../sites/registry';

export interface ActionTab {
  id?: number | undefined;
  url?: string | undefined;
}

export interface ActionDependencies {
  sendMessage(tabId: number, message: Record<string, unknown>): Promise<unknown>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function isSupportedOverlayUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return false;
    return resolveArticleModule(value) !== null;
  } catch {
    return false;
  }
}

export function isCollectorOwnerUrl(value: string): boolean {
  if (isSupportedOverlayUrl(value)) return true;
  try {
    const url = new URL(value);
    const extension = new URL(chrome.runtime.getURL('/'));
    return url.origin === extension.origin && !url.hash
      && (url.pathname === '/sidebar.html' || url.pathname === '/search.html');
  } catch {
    return false;
  }
}

export async function handleActionClick(
  tab: ActionTab,
  dependencies: ActionDependencies,
): Promise<boolean> {
  if (tab.id === undefined || !tab.url || !isSupportedOverlayUrl(tab.url)) return false;
  try {
    const response = await dependencies.sendMessage(tab.id, {
      target: 'content', action: 'overlay.reload',
    });
    return isRecord(response) && response.ok === true;
  } catch {
    return false;
  }
}
