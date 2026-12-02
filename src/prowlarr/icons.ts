export function prowlarrActionIcon(doc: Document, kind: 'client' | 'file', phase?: 'pending' | 'done' | 'error'): SVGSVGElement {
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [name, value] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false', class: 'prowlarr-action-icon' })) svg.setAttribute(name, value);
  const path = doc.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', phase === 'pending' ? 'M20 12a8 8 0 1 1-8-8'
    : phase === 'done' ? 'm5 12 4 4L19 6'
    : kind === 'client' ? 'm22 2-7 20-4-9-9-4 20-7ZM22 2 11 13'
    : 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5');
  svg.append(path); return svg;
}
