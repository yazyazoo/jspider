import {
  createTcsFollowOutboxFilename,
  parseTcsFollowOutbox,
  type TcsFollowOutbox,
} from '../domain/tcs-follow-registration';
import {
  readDirectoryPermission,
  type LogDirectoryRepositoryLike,
  type WritableDirectoryHandle,
} from './log-directory';

export interface PendingTcsFollowOutbox {
  fileName: string;
  document: TcsFollowOutbox;
}

type OutboxDirectory = WritableDirectoryHandle & {
  removeEntry?(name: string): Promise<void>;
};

function safeOutboxFileName(value: string): string {
  if (!value.endsWith('.tcs.json') || value.includes('/') || value.includes('\\') || value.length > 259) {
    throw new Error('Nome outbox TCS non valido.');
  }
  return value;
}

async function requirePairedLog(directory: OutboxDirectory, document: TcsFollowOutbox): Promise<void> {
  let value: unknown;
  try {
    const handle = await directory.getFileHandle(document.pairedLogFileName);
    value = JSON.parse(await (await handle.getFile()).text()) as unknown;
  } catch {
    throw new Error('Log associato TCS Follow mancante o illeggibile.');
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)
    || (value as Record<string, unknown>).fileName !== document.pairedLogFileName
    || (value as Record<string, unknown>).runId !== document.registrationId) {
    throw new Error('Il registrationId del log associato non coincide con l’outbox TCS.');
  }
}

async function readDocument(directory: OutboxDirectory, fileName: string): Promise<TcsFollowOutbox> {
  try {
    const handle = await directory.getFileHandle(fileName);
    const text = await (await handle.getFile()).text();
    return parseTcsFollowOutbox(JSON.parse(text) as unknown);
  } catch (reason) {
    if (reason instanceof Error && reason.message.startsWith('Outbox TCS')) throw reason;
    throw new Error(`Outbox TCS illeggibile: ${fileName}`);
  }
}

async function optionalDocument(directory: OutboxDirectory, fileName: string): Promise<TcsFollowOutbox | null> {
  try { return await readDocument(directory, fileName); }
  catch (reason) {
    if (reason instanceof DOMException && reason.name === 'NotFoundError') return null;
    if (reason instanceof Error && reason.message === `Outbox TCS illeggibile: ${fileName}`) {
      try { await directory.getFileHandle(fileName); }
      catch (missing) {
        if (missing instanceof DOMException && missing.name === 'NotFoundError') return null;
      }
    }
    throw reason;
  }
}

export class TcsFollowOutboxStore {
  constructor(
    private readonly repository: LogDirectoryRepositoryLike,
    private readonly nonce: () => string = () => crypto.randomUUID(),
  ) {}

  private async directory(): Promise<OutboxDirectory> {
    const directory = await this.repository.load() as OutboxDirectory | null;
    if (!directory) throw new Error('Configura la cartella log per usare TCS Follow.');
    const permission = await readDirectoryPermission(directory);
    if (permission !== 'granted' && permission !== 'unknown') {
      throw new Error('Permesso alla cartella log richiesto per TCS Follow.');
    }
    return directory;
  }

  private async atomicWrite(directory: OutboxDirectory, fileName: string, document: TcsFollowOutbox): Promise<void> {
    const safeName = safeOutboxFileName(fileName);
    const suffix = this.nonce().replace(/[^a-z0-9_-]/gi, '');
    if (!suffix) throw new Error('Nome temporaneo outbox TCS non valido.');
    const temporaryName = `.${safeName}.${suffix}.tmp`;
    const serialized = `${JSON.stringify(parseTcsFollowOutbox(document), null, 2)}\n`;
    try {
      const temporary = await directory.getFileHandle(temporaryName, { create: true });
      const temporaryWriter = await temporary.createWritable();
      await temporaryWriter.write(serialized);
      await temporaryWriter.close();

      const committedText = await (await temporary.getFile()).text();
      const destination = await directory.getFileHandle(safeName, { create: true });
      const destinationWriter = await destination.createWritable();
      await destinationWriter.write(committedText);
      await destinationWriter.close();
    } finally {
      try { await directory.removeEntry?.(temporaryName); } catch { /* A stale temp is never treated as an outbox. */ }
    }
  }

  async write(document: TcsFollowOutbox): Promise<void> {
    const valid = parseTcsFollowOutbox(document);
    const fileName = createTcsFollowOutboxFilename(valid.pairedLogFileName);
    const directory = await this.directory();
    await requirePairedLog(directory, valid);
    const existing = await optionalDocument(directory, fileName);
    if (existing) {
      if (JSON.stringify(existing) === JSON.stringify(valid)) return;
      throw new Error('Outbox TCS già esistente.');
    }
    await this.atomicWrite(directory, fileName, valid);
  }

  async update(
    fileName: string,
    change: (current: TcsFollowOutbox) => TcsFollowOutbox | Promise<TcsFollowOutbox>,
  ): Promise<TcsFollowOutbox> {
    const safeName = safeOutboxFileName(fileName);
    const directory = await this.directory();
    const current = await readDocument(directory, safeName);
    const updated = parseTcsFollowOutbox(await change(current));
    if (updated.registrationId !== current.registrationId
      || updated.pairedLogFileName !== current.pairedLogFileName) {
      throw new Error('Identità outbox TCS non modificabile.');
    }
    await requirePairedLog(directory, updated);
    await this.atomicWrite(directory, safeName, updated);
    return updated;
  }

  async listPending(): Promise<PendingTcsFollowOutbox[]> {
    const directory = await this.directory();
    const pending: PendingTcsFollowOutbox[] = [];
    for await (const [name, handle] of directory.entries()) {
      if (handle.kind !== 'file' || !name.endsWith('.tcs.json')) continue;
      const document = await readDocument(directory, name);
      if (document.state !== 'registered') pending.push({ fileName: name, document });
    }
    return pending.sort((left, right) => left.fileName.localeCompare(right.fileName));
  }
}
