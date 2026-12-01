export function parseSearchSeason(value: string): number | undefined {
  const text = value.trim();
  if (!text) return undefined;
  const match = text.match(/^s?(\d+)$/i);
  const season = match ? Number(match[1]) : NaN;
  if (!Number.isSafeInteger(season) || season < 1) throw new Error('Verifica la stagione: inserisci S01 oppure 1, o lascia vuoto per tutte.');
  return season;
}
