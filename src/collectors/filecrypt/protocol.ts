import config from './config.json';

type FilecryptWaiting = { state: 'waiting'; message: string };
export type FilecryptAgentResult = FilecryptWaiting | { state: 'ready'; links: string[] };
export type FilecryptResult = FilecryptWaiting
  | { state: 'ready'; links: string[]; entryUrl: string; lastUnlockedUrl: string };

export function normalizeFilecryptUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (!config.origins.includes(url.origin) || url.username || url.password || url.port
      || !new RegExp(config.containerPath, 'i').test(url.pathname)) return null;
    return url.origin + url.pathname;
  } catch { return null; }
}

export function sameFilecryptContainer(left: unknown, right: unknown): boolean {
  const a = normalizeFilecryptUrl(left);
  const b = normalizeFilecryptUrl(right);
  return Boolean(a && b && new URL(a).pathname.toLowerCase() === new URL(b).pathname.toLowerCase());
}
