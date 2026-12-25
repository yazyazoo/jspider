const releaseMarker = /^(?:19\d{2}|20\d{2}|s\d{1,2}(?:e\d{1,3})*|\d{1,2}x\d{1,3}|(?:2160|1080|720|576|480)[pi]|[48]k|uhd|webdl|webrip|bluray|bdrip|brrip|hdtv|dvdrip|hdrip|ac3|eac3|aac|dts(?:hd)?|hevc|[xh]26[45]|av1)$/;
const languageTag = /^(?:ita|italian|eng|multi|dual)$/;

function tokens(label: string): string[] {
  return label.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/\bm\.\s*d\b/g, 'md').replace(/\bweb[.\s_-]+(dl|rip)\b/g, 'web$1')
    .replace(/\be[.\s_-]+ac[.\s_-]*3\b/g, 'eac3').replace(/\bac[.\s_-]+3\b/g, 'ac3')
    .match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function hasMdAudioTag(releaseName: string, title: string): boolean {
  const words = tokens(releaseName);
  if (!words.includes('md')) return false;
  const titleWords = tokens(title);
  const hasTitle = titleWords.length > 0 && titleWords.every((word, index) => words[index] === word);
  const titleEnd = hasTitle ? titleWords.length : 0;
  const suffix = words.slice(titleEnd);
  const marker = suffix.findIndex((word, index) => (hasTitle || index > 0) && releaseMarker.test(word));

  return suffix.some((word, index) => {
    if (word !== 'md') return false;
    if (marker !== -1 && index > marker) return true;
    const previous = suffix[index - 1] ?? '';
    const next = suffix[index + 1] ?? '';
    return ((hasTitle || marker > index) && languageTag.test(previous))
      || (hasTitle && (languageTag.test(next) || releaseMarker.test(next)));
  });
}
