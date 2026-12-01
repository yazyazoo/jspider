export function normalizeAvinapticReport(report: string): string {
  const sectionName = (line: string) => line.trim().replace(/^\[\s*|\s*\]$/g, '').trim();
  const lines = report.split(/\r?\n/);
  const names = lines.map(sectionName);
  if (!names.some(name => /^(?:Info sul file|About file)$/i.test(name))
    || !names.some(name => /^(?:Traccia video|Video track)$/i.test(name))) return report;
  return lines.map(line => {
    const name = sectionName(line);
    if (/^(?:Info sul file|About file|Info generiche|Generic infos|Traccia video|Video track|Dati rilevanti|Relevant data|Magic|Edition entry|Capitoli|Chapters?|Menu)$/i.test(name)
      || /^(?:Traccia audio|Audio track)\b/i.test(name)) return '[ ' + name + ' ]';
    const pair = line.trim().match(/^(\S.*?)\s{2,}(\S.*)$/);
    if (!pair) return line;
    return pair[1]!.replace(/:\s*$/, '') + ': ' + pair[2]!.replace(/^:\s*/, '');
  }).join('\n');
}
