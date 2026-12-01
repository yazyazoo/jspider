import { parseMediaIdentifier } from '../domain/media-id';
import type { MediaKind } from '../domain/models';
import type { TmdbCandidate, TmdbSearchInput } from '../domain/tmdb';

interface MediaIdFields {
  form: HTMLFormElement;
  title: HTMLInputElement;
  year: HTMLInputElement;
  kind: HTMLSelectElement;
  identifier: HTMLInputElement;
}

export function candidateImdbId(candidate: TmdbCandidate): string {
  try {
    const identifier = parseMediaIdentifier(candidate.imdbUrl, candidate.mediaKind);
    return identifier.source === 'imdb' ? identifier.id : '';
  } catch { return ''; }
}

export function createMediaIdField(fields: MediaIdFields) {
  function sync(): void {
    const explicit = Boolean(fields.identifier.value.trim());
    fields.form.noValidate = true;
    fields.title.required = !explicit;
    fields.kind.required = !explicit;
  }
  fields.identifier.addEventListener('input', sync);
  sync();
  return {
    sync,
    read(mode: TmdbSearchInput['mode'], pageImdbId = ''): TmdbSearchInput {
      const identifier = fields.identifier.value.trim();
      if (identifier) parseMediaIdentifier(identifier, fields.kind.value);
      return {
        title: identifier ? '' : fields.title.value,
        year: identifier ? '' : fields.year.value,
        mediaKind: fields.kind.value as MediaKind,
        imdbId: pageImdbId,
        mode,
        ...(identifier ? { identifier } : {}),
      };
    },
    apply(candidate: TmdbCandidate): void {
      fields.title.value = candidate.title;
      fields.year.value = candidate.year;
      fields.kind.value = candidate.mediaKind;
      sync();
    },
  };
}
