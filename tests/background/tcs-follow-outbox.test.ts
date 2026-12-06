import { describe, expect, it, vi } from 'vitest';
import { TcsFollowOutboxStore } from '../../src/background/tcs-follow-outbox';
import { createTcsFollowOutbox, markTcsFollowStartRequested } from '../../src/domain/tcs-follow-registration';
import type { LogDirectoryRepositoryLike } from '../../src/background/log-directory';

const registrationId = '8f29f506-e4a1-4f85-bf30-7ad68994cafa';
const pairedLogFileName = '2026-12-05_serie_s01_8f29f506.json';

function pairedLog(runId = registrationId): string {
  return JSON.stringify({ runId, fileName: pairedLogFileName });
}

function document() {
  return createTcsFollowOutbox({
    registrationId,
    pairedLogFileName,
    draft: {
      workflowId: '4469927',
      sources: [{
        sourceId: 'a'.repeat(64), siteId: 'titanhd',
        articleUrl: 'https://titanhd.space/article/4k',
        versions: [{
          sourceVariantKey: 'titanhd:123:2160p',
          deliveryPaths: [{
            type: 'direct',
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
      show: { tmdbId: 328853, title: 'Serie di esempio', season: 1 },
      tcs: { collaborator: '@yazyazoo' },
    },
  });
}

function registrationRequest(current: ReturnType<typeof document>) {
  return {
    schemaVersion: 2 as const,
    registrationId: current.registrationId,
    pairedLogFileName: current.pairedLogFileName,
    show: current.draft.show,
    tcs: current.draft.tcs,
    sources: current.draft.sources,
    selection: current.draft.selection,
    workflowId: current.draft.workflowId,
    rarLinks: current.draft.submittedLinks,
    startedAt: '2026-12-05T12:00:01.000Z',
  };
}

function memoryDirectory(initial: Record<string, string> = {}) {
  const files = new Map(Object.entries(initial));
  const events: string[] = [];
  const directory = {
    name: 'logs',
    async queryPermission() { return 'granted' as PermissionState; },
    async *entries() {
      for (const name of files.keys()) yield [name, { kind: 'file', name }];
    },
    async getFileHandle(name: string, options?: { create?: boolean }) {
      if (!files.has(name) && !options?.create) throw new DOMException('missing', 'NotFoundError');
      if (!files.has(name)) files.set(name, '');
      return {
        name,
        async getFile() { return { async text() { return files.get(name) ?? ''; } }; },
        async createWritable() {
          let staged = files.get(name) ?? '';
          return {
            async write(value: string) { staged = value; events.push(`write:${name}`); },
            async close() { files.set(name, staged); events.push(`close:${name}`); },
          };
        },
      };
    },
    async removeEntry(name: string) { files.delete(name); events.push(`remove:${name}`); },
  };
  return { directory, files, events };
}

describe('TCS Follow outbox store', () => {
  it('closes a same-directory temporary write before atomically committing the companion', async () => {
    const memory = memoryDirectory({ [pairedLogFileName]: pairedLog() });
    const store = new TcsFollowOutboxStore({ async load() { return memory.directory as never; } });

    await store.write(document());

    const finalName = '2026-12-05_serie_s01_8f29f506.tcs.json';
    expect(JSON.parse(memory.files.get(finalName) ?? '')).toEqual(document());
    expect(memory.events).toEqual([
      `write:.${finalName}.journal.tmp`, `close:.${finalName}.journal.tmp`,
      `write:${finalName}`, `close:${finalName}`, `remove:.${finalName}.journal.tmp`,
    ]);
  });

  it('updates validated documents and lists every non-registered outbox', async () => {
    const memory = memoryDirectory({ [pairedLogFileName]: pairedLog() });
    const store = new TcsFollowOutboxStore({ async load() { return memory.directory as never; } });
    await store.write(document());
    const fileName = '2026-12-05_serie_s01_8f29f506.tcs.json';
    await store.update(fileName, current => markTcsFollowStartRequested(current, '2026-12-05T12:00:00.000Z'));

    expect(await store.listPending()).toEqual([{
      fileName,
      document: expect.objectContaining({
        registrationId,
        draft: expect.objectContaining({ startAttempt: { status: 'requested', requestedAt: '2026-12-05T12:00:00.000Z' } }),
      }),
    }]);

    await store.update(fileName, current => ({
      ...current, state: 'registered', request: registrationRequest(current as ReturnType<typeof document>),
    }));
    expect(await store.listPending()).toEqual([]);
  });

  it('fails closed for missing permission, malformed outboxes and failed close', async () => {
    const denied = new TcsFollowOutboxStore({ async load() {
      return { name: 'logs', async queryPermission() { return 'prompt' as PermissionState; } } as never;
    } });
    await expect(denied.write(document())).rejects.toThrow('Permesso');

    const malformed = memoryDirectory({ 'broken.tcs.json': '{nope' });
    await expect(new TcsFollowOutboxStore({ async load() { return malformed.directory as never; } })
      .listPending()).rejects.toThrow('Outbox TCS illeggibile');

    const close = vi.fn(async () => { throw new Error('disk full'); });
    const files = new Map([[pairedLogFileName, pairedLog()]]);
    const repository: LogDirectoryRepositoryLike = { async load() {
      return {
        name: 'logs', async queryPermission() { return 'granted' as PermissionState; },
        async getFileHandle(name: string, options?: { create?: boolean }) {
          if (!files.has(name) && !options?.create) throw new DOMException('missing', 'NotFoundError');
          if (files.has(name) && !options?.create) {
            return { async getFile() { return { async text() { return files.get(name) ?? ''; } }; } };
          }
          return { async createWritable() { return { async write() {}, close }; } };
        },
      } as never;
    } };
    await expect(new TcsFollowOutboxStore(repository).write(document())).rejects.toThrow('disk full');
    expect(close).toHaveBeenCalledOnce();
  });

  it('requires the paired log on disk with the same registration ID before writing', async () => {
    const missing = memoryDirectory();
    await expect(new TcsFollowOutboxStore({ async load() { return missing.directory as never; } })
      .write(document())).rejects.toThrow(/log associato/i);

    const mismatched = memoryDirectory({ [pairedLogFileName]: pairedLog('different-run') });
    await expect(new TcsFollowOutboxStore({ async load() { return mismatched.directory as never; } })
      .write(document())).rejects.toThrow(/registrationId/i);
  });

  it('recovers the durable journal when creating the destination leaves an empty final file', async () => {
    const memory = memoryDirectory({ [pairedLogFileName]: pairedLog() });
    const finalName = '2026-12-05_serie_s01_8f29f506.tcs.json';
    const journalName = `.${finalName}.journal.tmp`;
    const originalGetFileHandle = memory.directory.getFileHandle.bind(memory.directory);
    let failDestination = true;
    const directory = {
      ...memory.directory,
      async getFileHandle(name: string, options?: { create?: boolean }) {
        const handle = await originalGetFileHandle(name, options);
        if (name !== finalName || !options?.create || !failDestination) return handle;
        return {
          ...handle,
          async createWritable() {
            const writer = await handle.createWritable();
            return {
              write: writer.write.bind(writer),
              async close() { throw new Error('destination crash'); },
            };
          },
        };
      },
    };
    const store = new TcsFollowOutboxStore({ async load() { return directory as never; } });

    await expect(store.write(document())).rejects.toThrow('destination crash');
    expect(memory.files.get(finalName)).toBe('');
    expect(JSON.parse(memory.files.get(journalName) ?? '')).toEqual(document());
    expect(await store.listPending()).toEqual([{
      fileName: finalName,
      document: expect.objectContaining({ registrationId }),
    }]);

    failDestination = false;
    await store.update(finalName, current => current);
    expect(memory.files.has(journalName)).toBe(false);
    expect(JSON.parse(memory.files.get(finalName) ?? '')).toEqual(document());
  });
});
