import type { ResultsInput } from './views/contracts';
import { resultRenderers } from './views/registry';
import { filterDisplayOffers, normalizeDisplay } from './display';
const memories = new WeakMap<HTMLElement, {
    identity: string | undefined;
    states: Map<string, unknown>;
}>();
export function renderSearchResults(document: Document, target: HTMLElement, input: ResultsInput): void {
    const focus = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.focusKey : undefined;
    let memory = memories.get(target);
    if (!memory || memory.identity !== input.identity) {
        memory = { identity: input.identity, states: new Map() };
        memories.set(target, memory);
    }
    else {
        const previous = target.dataset.renderer, renderer = previous ? resultRenderers[previous] : undefined;
        if (previous && renderer?.capture)
            memory.states.set(previous, renderer.capture(target, memory.states.get(previous)));
    }
    const display = input.display ?? normalizeDisplay(null);
    const sites = input.display ? input.sites.map(site => ({ ...site, offers: filterDisplayOffers(site.offers, display) })) : input.sites;
    target.dataset.renderer = display.renderer;
    const renderer = resultRenderers[display.renderer]!;
    renderer.render(document, target, { ...input, display, sites, statusSites: input.statusSites??input.sites });
    renderer.restore?.(target, memory.states.get(display.renderer));
    if (!sites.some(site => site.offers.length) && input.sites.some(site => site.offers.length)) {
        const note = document.createElement('p');
        note.className = 'muted';
        note.textContent = 'Nessuna versione con i filtri attivi.';
        target.append(note);
    }
    if (focus)
        [...target.querySelectorAll<HTMLElement>('[data-focus-key]')].find(node => node.dataset.focusKey === focus)?.focus({ preventScroll: true });
}
