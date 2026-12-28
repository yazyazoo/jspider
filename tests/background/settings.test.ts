import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  loadEmbySettings,
  loadSettings,
  settingsSummary,
  updateSettings,
} from '../../src/background/settings';
import { ConfigFileRepository, type WritableConfigFile } from '../../src/background/config-file';
import { handle, serializeError } from '../../src/background/application';

const STORAGE_KEY = 'jspider.settings';
let storage: Record<string, unknown>;
let localConfig: unknown;
let localConfigReadError: Error | null;
let configHandle: WritableConfigFile | null;
let writeFailure: boolean;

beforeEach(() => {
  storage = {};
  localConfig = {};
  localConfigReadError = null;
  writeFailure = false;
  configHandle = {
    name: 'config.local.json',
    async getFile() {
      if (localConfigReadError) throw localConfigReadError;
      return { text: async () => JSON.stringify(localConfig) };
    },
    async createWritable() {
      let text = '';
      return {
        async write(value: string) { text = value; },
        async close() {
          if (writeFailure) throw new DOMException('denied', 'NotAllowedError');
          localConfig = JSON.parse(text);
        },
      };
    },
  } as unknown as WritableConfigFile;
  vi.spyOn(ConfigFileRepository.prototype, 'load').mockImplementation(async () => configHandle);
  vi.stubGlobal('fetch', vi.fn(async () => ({
    ok: localConfig !== undefined,
    status: localConfig === undefined ? 404 : 200,
    async text() {
      if (localConfigReadError) throw localConfigReadError;
      return JSON.stringify(localConfig);
    },
  }) as Response));
  vi.stubGlobal('chrome', {
    runtime: {
      getURL(path: string) {
        return `chrome-extension://jspider/${path}`;
      },
    },
    storage: {
      local: {
        get: vi.fn(async (key: string) => {
          return { [key]: storage[key] };
        }),
        async set(values: Record<string, unknown>) {
          Object.assign(storage, values);
        },
      },
    },
  });
});

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('visible extension settings', () => {
  it('keeps malformed packaged configuration out of settings errors and Quick Workflow diagnostics', async () => {
    configHandle = null;
    vi.stubGlobal('fetch', vi.fn(async () => new Response('Bearer fake-example-token')));
    const message = 'config.local.json non è un JSON valido. Correggi il file prima di continuare.';
    const settingsError = await handle({target: 'background', action: 'settings.get'}, {}).catch(serializeError);
    const workflowError = await handle({
      target: 'background', action: 'taskflow.quickWorkflow', sourceUrl: 'https://titanhd.space/catalogo/11218',
      variants: [], hosts: [], autodownload: false,
    }, {}).catch(serializeError);
    const log = await handle({target: 'background', action: 'taskflow.quickWorkflowLog.get'}, {});
    expect(settingsError).toMatchObject({message});
    expect(workflowError).toMatchObject({message});
    expect(log).toMatchObject({entries: expect.arrayContaining([
      expect.objectContaining({kind: 'error', payload: expect.objectContaining({message})}),
    ])});
    expect(JSON.stringify([settingsError, workflowError, log])).not.toMatch(/Bearer|fake-example/i);
  });
  it('saves normalized Follow settings and keeps the Bearer out of summaries and Chromium mirrors', async () => {
    const saved = await updateSettings({ followBaseUrl: ' https://TCS.example/ ',
      followToken: ' test-follow-token ', followCollaborator: '  @operator  ' });
    expect(await loadSettings()).toMatchObject({followBaseUrl: 'https://tcs.example',
      followToken: 'test-follow-token', followCollaborator: '@operator'});
    expect(saved).toMatchObject({followBaseUrl: 'https://tcs.example', followConfigured: true,
      followCollaborator: '@operator'});
    expect(JSON.stringify(saved)).not.toContain('test-follow-token');
    expect(JSON.stringify(storage)).not.toContain('test-follow-token');
    await updateSettings({followCollaborator: ''});
    expect(localConfig).toMatchObject({followToken: 'test-follow-token', followCollaborator: ''});
    await updateSettings({followBaseUrl: 'https://different.example'});
    expect(localConfig).toMatchObject({followToken: ''});
  });

  it('rejects invalid Follow settings before editing the file and disables invalid external settings', async () => {
    await expect(updateSettings({followBaseUrl: 'http://remote.example'})).rejects.toThrow('HTTPS');
    await expect(updateSettings({followCollaborator: 'x'.repeat(257)})).rejects.toThrow();
    expect(localConfig).toEqual({});
    localConfig = { followBaseUrl: 'http://remote.example', followToken: 'synthetic-key' };
    expect(await settingsSummary()).toMatchObject({ followConfigured: false, followBaseUrl: '' });
  });

  it('returns the saved Follow token only to the settings sidebar when requested', async () => {
    localConfig = { followBaseUrl: 'https://follow.example', followToken: 'test-follow-token' };
    const sidebar = { url: 'chrome-extension://jspider/sidebar.html?view=settings' };
    const request = { target: 'background', action: 'settings.get' };
    const visible = { ...request, includeFollowToken: true };
    expect(await handle(request, sidebar)).not.toHaveProperty('followToken');
    expect(await handle(visible, { url: 'https://website.example/sidebar.html' })).not.toHaveProperty('followToken');
    expect(await handle(visible, { url: 'chrome-extension://jspider/search.html' })).not.toHaveProperty('followToken');
    expect(await handle(visible, sidebar)).toMatchObject({ followToken: 'test-follow-token' });
    expect(await handle({ ...visible, action: 'settings.save', settings: { followToken: 'new-test-token' } }, sidebar))
      .toMatchObject({ followToken: 'new-test-token' });
    expect(storage[STORAGE_KEY]).toMatchObject({ followToken: '' });
  });
  it('mirrors aMule from the file, saves UI edits and preserves password whitespace', async () => {
    localConfig = { amuleBaseUrl: 'https://amule.example', amulePassword: 'file-password', custom: 'keep' };
    storage[STORAGE_KEY] = { amuleBaseUrl: 'https://stale.example', amulePassword: 'stale' };
    expect(await loadSettings()).toMatchObject({ amuleBaseUrl: 'https://amule.example', amulePassword: 'file-password' });
    expect(await settingsSummary()).toMatchObject({ amuleBaseUrl: 'https://amule.example', amulePassword: 'file-password' });
    expect(storage[STORAGE_KEY]).toMatchObject({ amulePassword: 'file-password' });
    await updateSettings({ amuleBaseUrl: '  https://new.example/amule  ', amulePassword: '  exact password  ' });
    expect(localConfig).toMatchObject({ amuleBaseUrl: 'https://new.example/amule', amulePassword: '  exact password  ', custom: 'keep' });
    expect(storage[STORAGE_KEY]).toEqual(localConfig);
    localConfig = { ...(localConfig as Record<string, unknown>), amulePassword: 'external-edit' };
    expect(await settingsSummary()).toMatchObject({ amulePassword: 'external-edit' });
    expect(storage[STORAGE_KEY]).toMatchObject({ amulePassword: 'external-edit' });
    await updateSettings({ amuleBaseUrl: '', amulePassword: '' });
    expect(localConfig).toMatchObject({ amuleBaseUrl: '', amulePassword: '' });
    expect(storage[STORAGE_KEY]).toMatchObject({ amuleBaseUrl: '', amulePassword: '' });
  });

  it('does not mirror an aMule edit when writing the config fails', async () => {
    localConfig = { amuleBaseUrl: 'https://original.example', amulePassword: 'original' };
    await loadSettings();
    writeFailure = true;
    await expect(updateSettings({ amuleBaseUrl: 'https://unsaved.example', amulePassword: 'unsaved' })).rejects.toThrow('Chromium non è stato aggiornato');
    expect(localConfig).toEqual({ amuleBaseUrl: 'https://original.example', amulePassword: 'original' });
    expect(storage[STORAGE_KEY]).toMatchObject({ amuleBaseUrl: 'https://original.example', amulePassword: 'original' });
  });

  it('synchronizes the Prowlarr base URL from JSON, saves UI edits and supports clearing it', async () => {
    localConfig = { prowlarrBaseUrl: 'https://prowlarr.example', prowlarrApiKey: 'keep-key' };
    storage[STORAGE_KEY] = { prowlarrBaseUrl: 'https://stale.example' };
    expect(await loadSettings()).toMatchObject({ prowlarrBaseUrl: 'https://prowlarr.example' });
    expect(await settingsSummary()).toMatchObject({ prowlarrBaseUrl: 'https://prowlarr.example' });
    expect(storage[STORAGE_KEY]).toMatchObject({ prowlarrBaseUrl: 'https://prowlarr.example' });
    await updateSettings({ prowlarrBaseUrl: '  https://other.example/prowlarr  ' });
    expect(localConfig).toMatchObject({ prowlarrBaseUrl: 'https://other.example/prowlarr', prowlarrApiKey: 'keep-key' });
    expect(storage[STORAGE_KEY]).toMatchObject({ prowlarrBaseUrl: 'https://other.example/prowlarr' });
    localConfig = { ...(localConfig as Record<string, unknown>), prowlarrBaseUrl: 'https://external.example' };
    expect(await settingsSummary()).toMatchObject({ prowlarrBaseUrl: 'https://external.example' });
    await updateSettings({ prowlarrBaseUrl: '' });
    expect(localConfig).toMatchObject({ prowlarrBaseUrl: '' });
    expect(storage[STORAGE_KEY]).toMatchObject({ prowlarrBaseUrl: '' });
  });

  it('synchronizes Prowlarr from the authoritative file, saves UI edits and observes external changes', async () => {
    localConfig = { prowlarrApiKey: 'file-prowlarr', customSetting: 'keep' };
    storage[STORAGE_KEY] = { prowlarrApiKey: 'stale-browser' };
    expect(await loadSettings()).toMatchObject({ prowlarrApiKey: 'file-prowlarr' });
    expect(await settingsSummary()).toMatchObject({ prowlarrApiKey: 'file-prowlarr' });
    expect(storage[STORAGE_KEY]).toMatchObject({ prowlarrApiKey: 'file-prowlarr' });
    expect(await updateSettings({ prowlarrApiKey: '  ui-prowlarr  ' })).toMatchObject({ prowlarrApiKey: 'ui-prowlarr' });
    expect(localConfig).toMatchObject({ prowlarrApiKey: 'ui-prowlarr', customSetting: 'keep' });
    expect(storage[STORAGE_KEY]).toMatchObject({ prowlarrApiKey: 'ui-prowlarr' });
    localConfig = { ...(localConfig as Record<string, unknown>), prowlarrApiKey: 'external-prowlarr' };
    expect(await settingsSummary()).toMatchObject({ prowlarrApiKey: 'external-prowlarr' });
    expect(storage[STORAGE_KEY]).toMatchObject({ prowlarrApiKey: 'external-prowlarr' });
    await updateSettings({ prowlarrApiKey: '' });
    expect(localConfig).toMatchObject({ prowlarrApiKey: '' });
    expect(storage[STORAGE_KEY]).toMatchObject({ prowlarrApiKey: '' });
  });

  it('reads and saves Seerr-compatible connection settings without contacting the service', async () => {
    localConfig = {
      seerrBaseUrl: 'https://redprimerose-seerr.example',
      seerrApiKey: 'file-seerr-key',
      customSetting: 'keep',
    };
    expect(await loadSettings()).toMatchObject({
      seerrBaseUrl: 'https://redprimerose-seerr.example',
      seerrApiKey: 'file-seerr-key',
    });
    expect(await settingsSummary()).toMatchObject({
      seerrBaseUrl: 'https://redprimerose-seerr.example',
      seerrApiKey: 'file-seerr-key',
      seerrConfigured: true,
    });
    await updateSettings({
      seerrBaseUrl: '  https://new-seerr.example/  ',
      seerrApiKey: '  new-seerr-key  ',
    });
    expect(localConfig).toMatchObject({
      seerrBaseUrl: 'https://new-seerr.example/',
      seerrApiKey: 'new-seerr-key',
      customSetting: 'keep',
    });
  });

  it('does not report or store a Prowlarr edit when writing the file fails', async () => {
    localConfig = { prowlarrBaseUrl: 'https://original.example', prowlarrApiKey: 'original' };
    await loadSettings();
    writeFailure = true;
    await expect(updateSettings({ prowlarrBaseUrl: 'https://unsaved.example', prowlarrApiKey: 'unsaved' })).rejects.toThrow('Chromium non è stato aggiornato');
    expect(localConfig).toEqual({ prowlarrBaseUrl: 'https://original.example', prowlarrApiKey: 'original' });
    expect(storage[STORAGE_KEY]).toMatchObject({ prowlarrBaseUrl: 'https://original.example', prowlarrApiKey: 'original' });
  });


  it('defaults protected execution to true and remembers an explicit false from the UI', async () => {
    await expect(settingsSummary()).resolves.toMatchObject({ protectedExecution: true });
    await expect(updateSettings({ protectedExecution: false }))
      .resolves.toMatchObject({ protectedExecution: false });
    await expect(settingsSummary()).resolves.toMatchObject({ protectedExecution: false });
  });

  it('reads the file mode and writes UI changes back to that file and Chromium', async () => {
    localConfig = { protectedExecution: false };
    storage[STORAGE_KEY] = { protectedExecution: true };
    await expect(settingsSummary()).resolves.toMatchObject({ protectedExecution: false });
    await expect(updateSettings({ protectedExecution: true }))
      .resolves.toMatchObject({ protectedExecution: true, configFileLinked: true });
    expect(localConfig).toMatchObject({ protectedExecution: true });
    expect(storage[STORAGE_KEY]).toMatchObject({ protectedExecution: true });
  });

  it('bootstraps every missing setting from config.local.json', async () => {
    configHandle = null;
    localConfig = {
      taskflowBaseUrl: 'https://taskflow.local',
      taskflowToken: 'local-taskflow',
      tmdbCredential: 'local-tmdb',
      omdbApiKey: 'local-omdb',
      mdblistApiKey: 'local-mdblist',
    };

    await expect(loadSettings()).resolves.toEqual({
      followBaseUrl: '', followToken: '', followCollaborator: '',
      protectedExecution: true,
      amuleBaseUrl: '',
      amulePassword: '',
      prowlarrBaseUrl: '',
      prowlarrApiKey: '',
      seerrBaseUrl: '',
      seerrApiKey: '',
      taskflowBaseUrl: 'https://taskflow.local',
      taskflowToken: 'local-taskflow',
      tmdbCredential: 'local-tmdb',
      omdbApiKey: 'local-omdb',
      mdblistApiKey: 'local-mdblist',
    });
    expect(fetch).toHaveBeenCalledWith(
      'chrome-extension://jspider/config.local.json',
      { cache: 'no-store' },
    );
  });

  it('lets explicit local properties override and synchronize saved values', async () => {
    localConfig = {
      taskflowBaseUrl: 'https://taskflow.local',
      taskflowToken: 'local-taskflow',
      tmdbCredential: 'local-tmdb',
      omdbApiKey: 'local-omdb',
      mdblistApiKey: 'local-mdblist',
    };
    storage[STORAGE_KEY] = {
      taskflowToken: '',
      tmdbCredential: 'saved-tmdb',
      mdblistApiKey: 'saved-mdblist',
    };

    await expect(loadSettings()).resolves.toEqual({
      followBaseUrl: '', followToken: '', followCollaborator: '',
      protectedExecution: true,
      amuleBaseUrl: '',
      amulePassword: '',
      prowlarrBaseUrl: '',
      prowlarrApiKey: '',
      seerrBaseUrl: '',
      seerrApiKey: '',
      taskflowBaseUrl: 'https://taskflow.local',
      taskflowToken: 'local-taskflow',
      tmdbCredential: 'local-tmdb',
      omdbApiKey: 'local-omdb',
      mdblistApiKey: 'local-mdblist',
    });
    expect(storage[STORAGE_KEY]).toEqual({
      followBaseUrl: '', followToken: '', followCollaborator: '',
      protectedExecution: true,
      amuleBaseUrl: '',
      amulePassword: '',
      prowlarrBaseUrl: '',
      prowlarrApiKey: '',
      seerrBaseUrl: '',
      seerrApiKey: '',
      taskflowBaseUrl: 'https://taskflow.local',
      taskflowToken: 'local-taskflow',
      tmdbCredential: 'local-tmdb',
      omdbApiKey: 'local-omdb',
      mdblistApiKey: 'local-mdblist',
    });
  });

  it('treats an explicit empty local value as authoritative', async () => {
    localConfig = { mdblistApiKey: '' };
    storage[STORAGE_KEY] = {
      taskflowBaseUrl: 'https://taskflow.example',
      mdblistApiKey: 'saved-mdblist',
    };

    await expect(loadSettings()).resolves.toMatchObject({ mdblistApiKey: '' });
    expect(storage[STORAGE_KEY]).toMatchObject({ mdblistApiKey: '' });
  });

  it('reports malformed JSON without falling back to Chromium values', async () => {
    localConfig = {};
    localConfigReadError = new SyntaxError('Unexpected token');
    storage[STORAGE_KEY] = {
      taskflowBaseUrl: 'https://taskflow.example',
      taskflowToken: 'saved-taskflow',
      tmdbCredential: 'saved-tmdb',
      omdbApiKey: 'saved-omdb',
      mdblistApiKey: 'saved-mdblist',
    };
    await expect(loadSettings()).rejects.toThrow('Unexpected token');
    expect(chrome.storage.local.get).not.toHaveBeenCalled();
  });

  it('fills defaults for a config without OMDb and MDBList keys', async () => {
    localConfig = {
      taskflowBaseUrl: 'https://taskflow.example',
      taskflowToken: 'taskflow-secret',
      tmdbCredential: 'tmdb-secret',
    };

    await expect(loadSettings()).resolves.toEqual({
      followBaseUrl: '', followToken: '', followCollaborator: '',
      protectedExecution: true,
      amuleBaseUrl: '',
      amulePassword: '',
      prowlarrBaseUrl: '',
      prowlarrApiKey: '',
      seerrBaseUrl: '',
      seerrApiKey: '',
      taskflowBaseUrl: 'https://taskflow.example',
      taskflowToken: 'taskflow-secret',
      tmdbCredential: 'tmdb-secret',
      omdbApiKey: '',
      mdblistApiKey: '',
    });
  });

  it('returns every saved value in clear with its configuration state', async () => {
    localConfig = {
      embyBaseUrl: 'http://emby.example:8096',
      embyToken: 'emby-secret',
      _logDirectory: 'C:\\Media\\JSpider\\log',
      taskflowBaseUrl: 'https://taskflow.example',
      taskflowToken: 'taskflow-secret',
      tmdbCredential: 'tmdb-secret',
      omdbApiKey: 'omdb-secret',
      mdblistApiKey: 'mdblist-secret',
    };
    storage[STORAGE_KEY] = {
      taskflowBaseUrl: 'https://taskflow.example',
      taskflowToken: 'taskflow-secret',
      tmdbCredential: 'tmdb-secret',
      omdbApiKey: 'omdb-secret',
      mdblistApiKey: 'mdblist-secret',
    };

    await expect(settingsSummary()).resolves.toEqual({
      followBaseUrl: '', followConfigured: false, followCollaborator: '',
      protectedExecution: true,
      amuleBaseUrl: '',
      amulePassword: '',
      prowlarrBaseUrl: '',
      prowlarrApiKey: '',
      seerrBaseUrl: '',
      seerrApiKey: '',
      seerrConfigured: false,
      configFileLinked: true,
      taskflowBaseUrl: 'https://taskflow.example',
      taskflowToken: 'taskflow-secret',
      tmdbCredential: 'tmdb-secret',
      omdbApiKey: 'omdb-secret',
      mdblistApiKey: 'mdblist-secret',
      embyBaseUrl: 'http://emby.example:8096',
      embyToken: 'emby-secret',
      logDirectoryConfig: 'C:\\Media\\JSpider\\log',
      taskflowConfigured: true,
      tmdbConfigured: true,
      omdbConfigured: true,
      mdblistConfigured: true,
      embyConfigured: true,
    });
  });

  it('loads Emby only from the ignored local configuration', async () => {
    localConfig = {
      embyBaseUrl: 'http://emby.example:8096/',
      embyToken: 'emby-secret',
    };
    storage[STORAGE_KEY] = {
      embyBaseUrl: 'https://must-not-win.example',
      embyToken: 'must-not-win',
    };

    await expect(loadEmbySettings()).resolves.toEqual({
      baseUrl: 'http://emby.example:8096',
      token: 'emby-secret',
    });
  });

  it('persists OMDb and treats empty visible fields as explicit deletion', async () => {
    storage[STORAGE_KEY] = {
      taskflowBaseUrl: 'https://old.example',
      taskflowToken: 'old-taskflow',
      tmdbCredential: 'old-tmdb',
      omdbApiKey: 'old-omdb',
      mdblistApiKey: 'old-mdblist',
    };

    const result = await updateSettings({
      taskflowBaseUrl: 'https://taskflow.example',
      taskflowToken: '',
      tmdbCredential: '',
      omdbApiKey: 'new-omdb',
      mdblistApiKey: 'new-mdblist',
    });

    expect(storage[STORAGE_KEY]).toEqual({
      followBaseUrl: '', followToken: '', followCollaborator: '',
      protectedExecution: true,
      amuleBaseUrl: '',
      amulePassword: '',
      prowlarrBaseUrl: '',
      prowlarrApiKey: '',
      seerrBaseUrl: '',
      seerrApiKey: '',
      taskflowBaseUrl: 'https://taskflow.example',
      taskflowToken: '',
      tmdbCredential: '',
      omdbApiKey: 'new-omdb',
      mdblistApiKey: 'new-mdblist',
    });
    expect(result).toEqual({
      followBaseUrl: '', followConfigured: false, followCollaborator: '',
      protectedExecution: true,
      amuleBaseUrl: '',
      amulePassword: '',
      prowlarrBaseUrl: '',
      prowlarrApiKey: '',
      seerrBaseUrl: '',
      seerrApiKey: '',
      seerrConfigured: false,
      configFileLinked: true,
      taskflowBaseUrl: 'https://taskflow.example',
      taskflowToken: '',
      tmdbCredential: '',
      omdbApiKey: 'new-omdb',
      mdblistApiKey: 'new-mdblist',
      embyBaseUrl: '',
      embyToken: '',
      logDirectoryConfig: '',
      taskflowConfigured: false,
      tmdbConfigured: false,
      omdbConfigured: true,
      mdblistConfigured: true,
      embyConfigured: false,
    });
  });

  it('updates config-backed values from the UI and observes later external edits', async () => {
    localConfig = { mdblistApiKey: 'local-mdblist' };
    storage[STORAGE_KEY] = {
      taskflowBaseUrl: 'https://taskflow.example', mdblistApiKey: 'saved-mdblist',
    };

    const result = await updateSettings({ mdblistApiKey: 'ui-mdblist' });

    expect(result.mdblistApiKey).toBe('ui-mdblist');
    expect(localConfig).toMatchObject({ mdblistApiKey: 'ui-mdblist' });
    expect(storage[STORAGE_KEY]).toMatchObject({ mdblistApiKey: 'ui-mdblist' });
    localConfig = { ...(localConfig as Record<string, unknown>), mdblistApiKey: 'external-edit' };
    await expect(loadSettings()).resolves.toMatchObject({ mdblistApiKey: 'external-edit' });
    expect(chrome.storage.local.get).not.toHaveBeenCalled();
  });

  it('preserves unknown config fields and saves Emby and log path before mirroring Chromium', async () => {
    localConfig = { future: { keep: true }, embyToken: 'old' };
    await updateSettings({ embyBaseUrl: 'https://emby.example', embyToken: 'new', _logDirectory: '/work/JSpider/log' });
    expect(localConfig).toMatchObject({ future: { keep: true }, embyToken: 'new', _logDirectory: '/work/JSpider/log' });
    expect(storage[STORAGE_KEY]).toEqual(localConfig);
  });

  it('does not update Chromium when the file write fails', async () => {
    localConfig = { mdblistApiKey: 'original' };
    storage[STORAGE_KEY] = { mdblistApiKey: 'original' };
    writeFailure = true;
    await expect(updateSettings({ mdblistApiKey: 'unsaved' })).rejects.toThrow('Chromium non è stato aggiornato');
    expect(storage[STORAGE_KEY]).toEqual({ mdblistApiKey: 'original' });
    expect(localConfig).toEqual({ mdblistApiKey: 'original' });
  });

  it('requires an explicit file link for saving and never uses Chromium as a settings source', async () => {
    configHandle = null;
    localConfig = {};
    storage[STORAGE_KEY] = { taskflowToken: 'stale' };
    await expect(updateSettings({ taskflowToken: 'new' })).rejects.toThrow('Collega config.local.json');
    await expect(loadSettings()).resolves.toMatchObject({ taskflowToken: '' });
    expect(chrome.storage.local.get).not.toHaveBeenCalled();
  });
});
