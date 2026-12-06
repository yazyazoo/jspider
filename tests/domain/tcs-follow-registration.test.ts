import { describe, expect, it } from 'vitest';
import {
  createTcsFollowOutbox,
  createTcsFollowOutboxFilename,
  markTcsFollowStartRequested,
  parseTcsFollowOutbox,
  type TcsFollowRegistrationDraft,
} from '../../src/domain/tcs-follow-registration';

const registrationId = '8f29f506-e4a1-4f85-bf30-7ad68994cafa';
const pairedLogFileName = '2026-12-05_serie_s01_8f29f506.json';

function draft(): Omit<TcsFollowRegistrationDraft, 'startAttempt'> {
  return {
    workflowId: '4469927',
    sources: [{
      sourceId: 'a'.repeat(64), siteId: 'titanhd',
      articleUrl: 'https://titanhd.space/article/4k',
      versions: [{
        sourceVariantKey: 'titanhd:123:2160p',
        deliveryPaths: [{
          type: 'direct' as const,
          entryUrl: 'https://titanhd.space/article/4k',
          lastUnlockedUrl: 'https://titanhd.space/article/4k',
        }],
      }],
    }],
    selection: {
      hosts: ['terabytez.org'],
      versions: [{
        key: 'uhd', sourceId: 'a'.repeat(64), sourceVariantKey: 'titanhd:123:2160p',
        quality: '2160p', packageName: 'Serie di esempio - Stagione 1 - 2160p',
      }],
    },
    submittedLinks: ['https://terabytez.org/a/episode.part01.rar'],
    show: { tmdbId: 328853, traktId: 123456, title: 'Serie di esempio', season: 1 },
    tcs: { collaborator: '@yazyazoo' },
  };
}

describe('TCS Follow registration outbox', () => {
  it('derives the adjacent companion name and creates an awaiting-start envelope', () => {
    expect(createTcsFollowOutboxFilename(pairedLogFileName))
      .toBe('2026-12-05_serie_s01_8f29f506.tcs.json');

    expect(createTcsFollowOutbox({ registrationId, pairedLogFileName, draft: draft() }))
      .toEqual({
        schemaVersion: 1,
        kind: 'tcs-follow-registration',
        registrationId,
        pairedLogFileName,
        state: 'awaiting_start',
        draft: { ...draft(), startAttempt: null },
        attempts: [],
        request: null,
      });
  });

  it('rejects unsafe paired names, unknown states and attempt fields that could retain remote bodies', () => {
    expect(() => createTcsFollowOutboxFilename('../follow.json')).toThrow('nome');
    const valid = createTcsFollowOutbox({ registrationId, pairedLogFileName, draft: draft() });
    expect(() => parseTcsFollowOutbox({ ...valid, state: 'retrying' })).toThrow(/stato/i);
    expect(() => parseTcsFollowOutbox({
      ...valid,
      attempts: [{ timestamp: '2026-12-05T12:00:00.000Z', outcome: 'error', responseBody: 'Bearer secret' }],
    })).toThrow(/tentativo/i);
  });

  it('records a requested Start without mutating the awaiting-start document', () => {
    const original = createTcsFollowOutbox({ registrationId, pairedLogFileName, draft: draft() });
    const requested = markTcsFollowStartRequested(original, '2026-12-05T12:00:00.000Z');

    expect(original.draft.startAttempt).toBeNull();
    expect(requested.draft.startAttempt).toEqual({
      status: 'requested', requestedAt: '2026-12-05T12:00:00.000Z',
    });
    expect(parseTcsFollowOutbox(requested)).toEqual(requested);
  });

  it('rejects arbitrary show or TCS fields so credentials cannot enter the outbox', () => {
    const unsafe = draft() as Record<string, unknown>;
    unsafe.tcs = { collaborator: '@operator', token: 'Bearer secret' };
    expect(() => createTcsFollowOutbox({
      registrationId, pairedLogFileName,
      draft: unsafe as ReturnType<typeof draft>,
    })).toThrow(/draft/i);

    const valid = createTcsFollowOutbox({ registrationId, pairedLogFileName, draft: draft() });
    expect(() => parseTcsFollowOutbox({ ...valid, authorization: 'Bearer secret' }))
      .toThrow(/outbox/i);
    expect(() => parseTcsFollowOutbox({
      ...valid, draft: { ...valid.draft, cookieJar: 'secret' },
    })).toThrow(/draft/i);
  });
});
