import {comparisonBadge} from '../comparison/presentation';
import { archiveLinkCount } from './link-count';
import { formatAudioTrack } from '../../ui/audio-summary';
import type { ResultsInput } from './contracts';
import { sortTableOffers, type TableSortField } from './table-sort';
import { isOfferSelectable } from '../selection';
import { renderTechnicalSummary } from '../../sidebar/technical-summary';
import { videoBitrate, totalBitrate, equivalentVideoBitrate } from '../../domain/video-comparison';
import { linkDeliveryLabels } from '../presentation';
import { formatArticlePublishedOn } from '../article-publication';
const rate = (value: number) => value ? (value / 1e6).toLocaleString('it-IT', { maximumFractionDigits: 2 }) + ' Mb/s' : '—';
const bytes = (value: number | null) => value === null ? '—' : (value / 1024 ** 3).toLocaleString('it-IT', { maximumFractionDigits: 2 }) + ' GiB';
export function renderTable(doc: Document, target: HTMLElement, input: ResultsInput): void {
    const display = input.display!, wrap = doc.createElement('div'), table = doc.createElement('table'), head = doc.createElement('thead'), header = doc.createElement('tr'), body = doc.createElement('tbody');
    wrap.className = 'comparison-table-wrap';
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', 'Confronto versioni');
    table.className = 'comparison-table';
    const columns: [
        string,
        TableSortField
    ][] = [['✓', 'selected'], ['Versione / sito', 'title'], ['Video', 'resolution'], ['Bitrate video', 'equivalentVideoBitrate'], ['Totale', 'overallBitrate'], ['File / durata', 'totalBytes'], ['Audio', 'audioLanguage'], ['Link / azioni', 'linkCount'], ['Data articolo', 'articlePublishedOn']];
    for (const [label, field] of columns) {
        const th = doc.createElement('th'), button = doc.createElement('button');
        th.scope = 'col';
        th.setAttribute('aria-sort', display.sort.field === field ? display.sort.direction : 'none');
        button.type = 'button';
        button.textContent = label + (display.sort.field === field ? (display.sort.direction === 'ascending' ? ' ↑' : ' ↓') : ' ↕');
        button.className = 'table-sort';
        button.addEventListener('click', () => input.onSort?.(field));
        th.append(button);
        header.append(th);
    }
    head.append(header);
    table.append(head, body);
    for (const offer of sortTableOffers(input.sites.flatMap(site => site.offers), display.sort, input.ranking, input.selected)) {
        const tr = doc.createElement('tr'), v = offer.variant, t = v.technical;
        const isGlobalRecommendation = input.ranking.global.keys.includes(offer.id);
        tr.dataset.offerId = offer.id;
        tr.classList.toggle('selected', input.selected.has(offer.id));
        tr.classList.toggle('recommended-global', isGlobalRecommendation);
        tr.classList.toggle('recommended-site', !isGlobalRecommendation && Boolean(input.ranking.bySite[offer.siteId]?.keys.includes(offer.id)));
        const cell = (text = '') => { const td = doc.createElement('td'); td.textContent = text; tr.append(td); return td; };
        const checkbox = doc.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'offer-checkbox';
        checkbox.checked = input.selected.has(offer.id);
        checkbox.disabled = input.importing || !isOfferSelectable(offer);
        checkbox.setAttribute('aria-label', 'Seleziona ' + v.packageName);
        checkbox.dataset.focusKey = 'check:' + offer.id;
        checkbox.addEventListener('change', () => input.onToggle(offer.id, checkbox.checked));
        cell().append(checkbox);
        const identity = cell(), name = doc.createElement('strong');
        name.textContent = v.packageName;
        identity.className = 'table-version';
        identity.append(name);
        const comparison=comparisonBadge(doc,input.comparisonMarks?.[offer.id]);if(comparison)identity.append(comparison);
        const link = doc.createElement('a');
        try {
            const url = new URL(offer.articleUrl);
            if (['https:', 'http:'].includes(url.protocol))
                link.href = url.href;
        }
        catch { }
        link.textContent = offer.siteName + ' ↗';
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        identity.append(link);
        if (isGlobalRecommendation) {
            const star = doc.createElement('span');
            const quality = t.resolution === 2160 ? '4K' : t.resolution ? `${t.resolution}p` : 'globale';
            star.className = 'global-recommendation-mark';
            star.textContent = `★ Migliore ${quality}`;
            star.title = 'Proposta automatica globale';
            identity.append(star);
        }
        const warnings = [offer.identityUncertain ? 'Identità da verificare' : '', input.ranking.duplicateOf[offer.id] ? 'Stessi archivi di un’altra fonte' : '', v.linkError ?? ''].filter(Boolean);
        for (const text of warnings) {
            const note = doc.createElement('span');
            note.className = 'table-row-warning';
            note.textContent = text;
            identity.append(note);
        }
        const details = doc.createElement('details'), summary = doc.createElement('summary');
        summary.textContent = 'Dettagli';
        details.append(summary, renderTechnicalSummary(doc, t));
        const reason = doc.createElement('p');
        reason.textContent = input.ranking.global.reasons[offer.id] ?? input.ranking.bySite[offer.siteId]?.reasons[offer.id] ?? 'Scelta manuale.';
        details.append(reason);
        identity.append(details);
        cell([t.resolution ? t.resolution + 'p' : '—', t.codec, t.hdr, t.bitDepth ? t.bitDepth + ' bit' : ''].filter(Boolean).join(' · '));
        const video = cell(rate(videoBitrate(t)));
        if (equivalentVideoBitrate(t) !== videoBitrate(t)) {
            const eq = doc.createElement('small');
            eq.textContent = 'eq. AVC ' + rate(equivalentVideoBitrate(t));
            video.append(eq);
        }
        cell(rate(totalBitrate(t)));
        const file = cell(bytes(t.totalBytes));
        const duration = doc.createElement('small');
        duration.textContent = t.duration ? Math.floor(t.duration / 3600) + ' h ' + Math.floor(t.duration % 3600 / 60) + ' min' : 'Durata —';
        file.append(duration);
        const audio = cell();
        if (!t.audio?.length)
            audio.textContent = '—';
        for (const track of t.audio ?? []) {
            const line = doc.createElement('div');
            line.textContent = formatAudioTrack(track);
            audio.append(line);
        }
        const delivery = cell();
        delivery.textContent = offer.host === 'available' ? 'Archivi diretti · ' + archiveLinkCount(offer) : linkDeliveryLabels(v).join(' · ');
        if (offer.canThank && input.onUnlock) {
            const unlock = doc.createElement('button');
            unlock.type = 'button';
            unlock.className = 'secondary unlock-article';
            unlock.textContent = input.unlocking === offer.id ? 'Lettura…' : 'Ringrazia e rileggi';
            unlock.disabled = input.importing || Boolean(input.unlocking);
            unlock.title = offer.thanksHint ?? 'Leggi le versioni nascoste dal sito';
            unlock.addEventListener('click', () => input.onUnlock?.(offer.id));
            delivery.append(unlock);
        }
        if (offer.host === 'locked' && !offer.canThank) {
            const note = doc.createElement('small');
            note.textContent = offer.variant.collectors?.length ? 'Sblocca il contenitore qui sotto' : 'Link da verificare';
            delivery.append(note);
        }
        input.renderCollectors?.(delivery, offer);
        const error = input.unlockErrors?.[offer.id];
        if (error) {
            const note = doc.createElement('span');
            note.className = 'unlock-error';
            note.setAttribute('role', 'alert');
            note.textContent = error;
            delivery.append(note);
        }
        cell(formatArticlePublishedOn(offer.snapshot.articlePublishedOn));
        body.append(tr);
    }
    wrap.append(table);
    target.replaceChildren(wrap);
    const statuses = (input.statusSites ?? input.sites).filter(site => site.status !== 'complete' || site.message || site.truncated);
    if (statuses.length) {
        const p = doc.createElement('p');
        p.className = 'muted small';
        p.textContent = statuses.map(site => site.siteName + ' · ' + site.status + (site.message ? ' · ' + site.message : '') + (site.truncated ? ' · Risultati parziali: raggiunto il limite di ricerca.' : '')).join(' | ');
        target.append(p);
    }
}
