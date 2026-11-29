/** The page adapters supply the canonical article URL; discard only its fragment here. */
export function requireArticleSourceUrl(value: unknown): string {
  try {
    if (typeof value !== 'string' || !value.trim()) throw new Error();
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error();
    url.hash = '';
    return url.href;
  } catch {
    throw new Error('URL articolo di origine non valido.');
  }
}
