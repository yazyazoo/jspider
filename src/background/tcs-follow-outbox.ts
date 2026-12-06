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

function journalFileName(fileName: string): string {
  return `.${safeOutboxFileName(fileName)}.journal.tmp`;
}

function finalNameFromJournal(fileName: string): string | null {
  if (!fileName.startsWith('.') || !fileName.endsWith('.tcs.json.journal.tmp')) return null;
  return safeOutboxFileName(fileName.slice(1, -'.journal.tmp'.length));
}

type Candidate = { kind: 'missing' } | { kind: 'invalid' } | {
  kind: 'valid'; document: TcsFollowOutbox;
};

async function readCandidate(directory: OutboxDirectory, fileName: string): Promise<Candidate> {
  try {
    const handle = await directory.getFileHandle(fileName);
    const text = await (await handle.getFile()).text();
    return { kind: 'valid', document: parseTcsFollowOutbox(JSON.parse(text) as unknown) };
  } catch (reason) {
    if (reason instanceof DOMException && reason.name === 'NotFoundError') return { kind: 'missing' };
    return { kind: 'invalid' };
  }
}

async function recoverableDocument(
  directory: OutboxDirectory,
  fileName: string,
  optional = false,
): Promise<TcsFollowOutbox | null> {
  const safeName = safeOutboxFileName(fileName);
  const journal = await readCandidate(directory, journalFileName(safeName));
  if (journal.kind === 'valid') {
    if (createTcsFollowOutboxFilename(journal.document.pairedLogFileName) !== safeName) {
      throw new Error(`Outbox TCS illeggibile: ${safeName}`);
    }
    return journal.document;
  }
  const final = await readCandidate(directory, safeName);
  if (final.kind === 'valid') return final.document;
  if (optional && journal.kind === 'missing' && final.kind === 'missing') return null;
  throw new Error(`Outbox TCS illeggibile: ${safeName}`);
}

export class TcsFollowOutboxStore {
  constructor(private readonly repository: LogDirectoryRepositoryLike) {}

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
    const temporaryName = journalFileName(safeName);
    const serialized = `${JSON.stringify(parseTcsFollowOutbox(document), null, 2)}\n`;
    const temporary = await directory.getFileHandle(temporaryName, { create: true });
    const temporaryWriter = await temporary.createWritable();
    await temporaryWriter.write(serialized);
    await temporaryWriter.close();

    const committedText = await (await temporary.getFile()).text();
    const destination = await directory.getFileHandle(safeName, { create: true });
    const destinationWriter = await destination.createWritable();
    await destinationWriter.write(committedText);
    await destinationWriter.close();
    try { await directory.removeEntry?.(temporaryName); } catch { /* A valid duplicate journal is harmless. */ }
  }

  async write(document: TcsFollowOutbox): Promise<void> {
    const valid = parseTcsFollowOutbox(document);
    const fileName = createTcsFollowOutboxFilename(valid.pairedLogFileName);
    const directory = await this.directory();
    await requirePairedLog(directory, valid);
    const existing = await recoverableDocument(directory, fileName, true);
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
    const current = await recoverableDocument(directory, safeName);
    if (!current) throw new Error(`Outbox TCS illeggibile: ${safeName}`);
    const updated = parseTcsFollowOutbox(await change(current));
    if (updated.registrationId !== current.registrationId
      || updated.pairedLogFileName !== current.pairedLogFileName) {
      throw new Error('Identità outbox TCS non modificabile.');
    }
    await requirePairedLog(directory, updated);
    await this.atomicWrite(directory, safeName, updated);
    return updated;
  }

  async read(fileName: string): Promise<TcsFollowOutbox | null> {
    const directory = await this.directory();
    return recoverableDocument(directory, safeOutboxFileName(fileName), true);
  }

  async listPending(): Promise<PendingTcsFollowOutbox[]> {
    const directory = await this.directory();
    const pending: PendingTcsFollowOutbox[] = [];
    const fileNames = new Set<string>();
    for await (const [name, handle] of directory.entries()) {
      if (handle.kind !== 'file') continue;
      if (name.endsWith('.tcs.json')) fileNames.add(safeOutboxFileName(name));
      else {
        const recoveredName = finalNameFromJournal(name);
        if (recoveredName) fileNames.add(recoveredName);
      }
    }
    for (const name of [...fileNames].sort()) {
      const document = await recoverableDocument(directory, name);
      if (!document) throw new Error(`Outbox TCS illeggibile: ${name}`);
      if (document.state !== 'registered') pending.push({ fileName: name, document });
    }
    return pending;
  }
}
