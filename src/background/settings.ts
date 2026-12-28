import { normalizeTaskFlowBaseUrl } from '../domain/taskflow-url';
import { normalizeFollowBaseUrl } from '../domain/follow-url';
import { ConfigFileRepository, parseLocalConfig } from './config-file';

export interface StoredSettings {
  followBaseUrl: string;
  followToken: string;
  followCollaborator: string;
  protectedExecution: boolean;
  taskflowBaseUrl: string;
  taskflowToken: string;
  tmdbCredential: string;
  omdbApiKey: string;
  mdblistApiKey: string;
  amuleBaseUrl: string;
  amulePassword: string;
  prowlarrBaseUrl: string;
  prowlarrApiKey: string;
  seerrBaseUrl: string;
  seerrApiKey: string;
}

export interface SettingsSummary {
  followBaseUrl: string;
  followToken?: string;
  followConfigured: boolean;
  followCollaborator: string;
  protectedExecution: boolean;
  configFileLinked: boolean;
  taskflowBaseUrl: string;
  taskflowToken: string;
  tmdbCredential: string;
  omdbApiKey: string;
  mdblistApiKey: string;
  amuleBaseUrl: string;
  amulePassword: string;
  prowlarrBaseUrl: string;
  prowlarrApiKey: string;
  seerrBaseUrl: string;
  seerrApiKey: string;
  seerrConfigured: boolean;
  embyBaseUrl: string;
  embyToken: string;
  logDirectoryConfig: string;
  taskflowConfigured: boolean;
  tmdbConfigured: boolean;
  omdbConfigured: boolean;
  mdblistConfigured: boolean;
  embyConfigured: boolean;
}

export interface EmbySettings {
  baseUrl: string;
  token: string;
}

const STORAGE_KEY = 'jspider.settings';
const DEFAULT_BASE_URL = 'https://taskflow.redprimrose.mov';
const LOCAL_CONFIG_FILE = 'config.local.json';
const SETTINGS_KEYS = [
  'followBaseUrl',
  'followToken',
  'followCollaborator',
  'protectedExecution',
  'taskflowBaseUrl',
  'taskflowToken',
  'tmdbCredential',
  'omdbApiKey',
  'mdblistApiKey',
  'amuleBaseUrl',
  'amulePassword',
  'prowlarrBaseUrl',
  'prowlarrApiKey',
  'seerrBaseUrl',
  'seerrApiKey',
] as const satisfies readonly (keyof StoredSettings)[];

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function selectSettings(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(SETTINGS_KEYS
    .filter((key) => Object.prototype.hasOwnProperty.call(value, key))
    .map((key) => [key, value[key]]));
}

async function loadLocalConfig(): Promise<Record<string, unknown>> {
  const handle = await new ConfigFileRepository().load();
  if (handle) {
    try { return parseLocalConfig(await (await handle.getFile()).text()); }
    catch (reason) {
      if (reason instanceof DOMException) {
        throw new Error('File config non accessibile. Riautorizza config.local.json nelle impostazioni.');
      }
      throw reason;
    }
  }
  const response = await fetch(chrome.runtime.getURL(LOCAL_CONFIG_FILE), { cache: 'no-store' });
  if (response.status === 404) return {};
  if (!response.ok) throw new Error(`Lettura config.local.json: HTTP ${response.status}.`);
  return parseLocalConfig(await response.text());
}

function normalizeStoredBaseUrl(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return DEFAULT_BASE_URL;
  try { return normalizeTaskFlowBaseUrl(value.trim()); }
  catch { return DEFAULT_BASE_URL; }
}

function normalizeStored(value: unknown): StoredSettings {
  const raw = isRecord(value) ? value : {};
  let followBaseUrl = '';
  if (typeof raw.followBaseUrl === 'string' && raw.followBaseUrl.trim()) {
    try { followBaseUrl = normalizeFollowBaseUrl(raw.followBaseUrl); }
    catch { /* An invalid external setting disables Follow. */ }
  }
  const collaborator = typeof raw.followCollaborator === 'string' ? raw.followCollaborator.trim() : '';
  return {
    followBaseUrl,
    followToken: followBaseUrl && typeof raw.followToken === 'string' ? raw.followToken.trim() : '',
    followCollaborator: collaborator.length <= 256 ? collaborator : '',
    protectedExecution: typeof raw.protectedExecution === 'boolean' ? raw.protectedExecution : true,
    taskflowBaseUrl: normalizeStoredBaseUrl(raw.taskflowBaseUrl),
    taskflowToken: typeof raw.taskflowToken === 'string' ? raw.taskflowToken : '',
    tmdbCredential: typeof raw.tmdbCredential === 'string' ? raw.tmdbCredential : '',
    omdbApiKey: typeof raw.omdbApiKey === 'string' ? raw.omdbApiKey : '',
    mdblistApiKey: typeof raw.mdblistApiKey === 'string' ? raw.mdblistApiKey : '',
    amuleBaseUrl: typeof raw.amuleBaseUrl === 'string' ? raw.amuleBaseUrl : '',
    amulePassword: typeof raw.amulePassword === 'string' ? raw.amulePassword : '',
    prowlarrBaseUrl: typeof raw.prowlarrBaseUrl === 'string' ? raw.prowlarrBaseUrl : '',
    prowlarrApiKey: typeof raw.prowlarrApiKey === 'string' ? raw.prowlarrApiKey : '',
    seerrBaseUrl: typeof raw.seerrBaseUrl === 'string' ? raw.seerrBaseUrl : '',
    seerrApiKey: typeof raw.seerrApiKey === 'string' ? raw.seerrApiKey : '',
  };
}

export async function loadSettings(): Promise<StoredSettings> {
  const local = await loadLocalConfig();
  const settings = normalizeStored(selectSettings(local));
  await mirrorSettings(local, settings);
  return settings;
}

function mirrorSettings(local: Record<string, unknown>, settings: StoredSettings): Promise<void> {
  const cached: Record<string, unknown> = { ...local, ...settings, followToken: '' };
  delete cached.tcsFollowToken;
  return chrome.storage.local.set({ [STORAGE_KEY]: cached });
}

export async function loadEmbySettings(): Promise<EmbySettings> {
  const local = await loadLocalConfig();
  return {
    baseUrl: typeof local.embyBaseUrl === 'string' ? local.embyBaseUrl.trim().replace(/\/$/, '') : '',
    token: typeof local.embyToken === 'string' ? local.embyToken.trim() : '',
  };
}

export async function settingsSummary(includeFollowToken = false): Promise<SettingsSummary> {
  const local = await loadLocalConfig();
  const settings = normalizeStored(local);
  const emby = {
    baseUrl: typeof local.embyBaseUrl === 'string' ? local.embyBaseUrl.trim().replace(/\/$/, '') : '',
    token: typeof local.embyToken === 'string' ? local.embyToken.trim() : '',
  };
  await mirrorSettings(local, settings);
  return {
    followBaseUrl: settings.followBaseUrl,
    ...(includeFollowToken ? { followToken: settings.followToken } : {}),
    followConfigured: Boolean(settings.followBaseUrl && settings.followToken),
    followCollaborator: settings.followCollaborator,
    protectedExecution: settings.protectedExecution,
    configFileLinked: Boolean(await new ConfigFileRepository().load()),
    taskflowBaseUrl: settings.taskflowBaseUrl,
    taskflowToken: settings.taskflowToken,
    tmdbCredential: settings.tmdbCredential,
    omdbApiKey: settings.omdbApiKey,
    mdblistApiKey: settings.mdblistApiKey,
    amuleBaseUrl: settings.amuleBaseUrl,
    amulePassword: settings.amulePassword,
    prowlarrBaseUrl: settings.prowlarrBaseUrl,
    prowlarrApiKey: settings.prowlarrApiKey,
    seerrBaseUrl: settings.seerrBaseUrl,
    seerrApiKey: settings.seerrApiKey,
    seerrConfigured: Boolean(settings.seerrBaseUrl && settings.seerrApiKey),
    embyBaseUrl: emby.baseUrl,
    embyToken: emby.token,
    logDirectoryConfig: typeof local._logDirectory === 'string'
      ? local._logDirectory.trim() : '',
    taskflowConfigured: Boolean(settings.taskflowToken),
    tmdbConfigured: Boolean(settings.tmdbCredential),
    omdbConfigured: Boolean(settings.omdbApiKey),
    mdblistConfigured: Boolean(settings.mdblistApiKey),
    embyConfigured: Boolean(emby.baseUrl && emby.token),
  };
}

async function saveSettingsFile(patch: Record<string, unknown>, includeFollowToken: boolean): Promise<SettingsSummary> {
  const handle = await new ConfigFileRepository().load();
  if (!handle) throw new Error('Collega config.local.json nelle impostazioni prima di salvare. Nessun valore è stato modificato.');
  const local = parseLocalConfig(await (await handle.getFile()).text());
  const current = normalizeStored(local);
  const base = typeof patch.followBaseUrl === 'string' ? patch.followBaseUrl.trim() : current.followBaseUrl;
  const followBaseUrl = base ? normalizeFollowBaseUrl(base) : '';
  const followCollaborator = typeof patch.followCollaborator === 'string'
    ? patch.followCollaborator.trim() : current.followCollaborator;
  if (followCollaborator.length > 256) throw new Error('Il collaboratore Follow supera i 256 caratteri.');
  const token = typeof patch.followToken === 'string' ? patch.followToken.trim()
    : followBaseUrl === current.followBaseUrl ? current.followToken : '';
  const next: StoredSettings = {
    followBaseUrl,
    followCollaborator,
    followToken: followBaseUrl ? token : '',
    protectedExecution: typeof patch.protectedExecution === 'boolean'
      ? patch.protectedExecution : current.protectedExecution,
    taskflowBaseUrl: typeof patch.taskflowBaseUrl === 'string' && patch.taskflowBaseUrl.trim()
      ? normalizeTaskFlowBaseUrl(patch.taskflowBaseUrl.trim()) : current.taskflowBaseUrl,
    taskflowToken: typeof patch.taskflowToken === 'string' ? patch.taskflowToken.trim() : current.taskflowToken,
    tmdbCredential: typeof patch.tmdbCredential === 'string' ? patch.tmdbCredential.trim() : current.tmdbCredential,
    omdbApiKey: typeof patch.omdbApiKey === 'string' ? patch.omdbApiKey.trim() : current.omdbApiKey,
    mdblistApiKey: typeof patch.mdblistApiKey === 'string' ? patch.mdblistApiKey.trim() : current.mdblistApiKey,
    amuleBaseUrl: typeof patch.amuleBaseUrl === 'string' ? patch.amuleBaseUrl.trim() : current.amuleBaseUrl,
    amulePassword: typeof patch.amulePassword === 'string' ? patch.amulePassword : current.amulePassword,
    prowlarrBaseUrl: typeof patch.prowlarrBaseUrl === 'string' ? patch.prowlarrBaseUrl.trim() : current.prowlarrBaseUrl,
    prowlarrApiKey: typeof patch.prowlarrApiKey === 'string' ? patch.prowlarrApiKey.trim() : current.prowlarrApiKey,
    seerrBaseUrl: typeof patch.seerrBaseUrl === 'string' ? patch.seerrBaseUrl.trim() : current.seerrBaseUrl,
    seerrApiKey: typeof patch.seerrApiKey === 'string' ? patch.seerrApiKey.trim() : current.seerrApiKey,
  };
  const document: Record<string, unknown> = { ...local, ...next };
  for (const key of ['embyBaseUrl', 'embyToken', '_logDirectory']) {
    if (typeof patch[key] === 'string') document[key] = patch[key].trim();
  }
  try {
    const writable = await handle.createWritable();
    await writable.write(`${JSON.stringify(document, null, 2)}\n`);
    await writable.close();
  } catch {
    throw new Error('Salvataggio del file non riuscito. Riautorizza config.local.json; Chromium non è stato aggiornato.');
  }
  return settingsSummary(includeFollowToken);
}

export async function updateSettings(patch: Record<string, unknown>, includeFollowToken = false): Promise<SettingsSummary> {
  const save = () => saveSettingsFile(patch, includeFollowToken);
  return typeof navigator !== 'undefined' && navigator.locks
    ? navigator.locks.request('jspider-config-settings', save) : save();
}

