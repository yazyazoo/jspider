// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  fillSettingsFields,
  assertCompatibleSettingsFields,
  readSettingsFields,
  type SettingsFields,
} from '../../src/sidebar/settings-form';

function fields(): SettingsFields {
  document.body.innerHTML = `
    <input id="url">
    <input id="taskflow">
    <input id="follow-url">
    <input id="collaborator">
    <input id="tmdb">
    <input id="omdb">
    <input id="mdblist">
    <input id="amule-url">
    <input id="amule-password">
    <input id="prowlarr-url">
    <input id="prowlarr">
    <input id="seerr-url">
    <input id="seerr-key">
  `;
  return {
    taskflowBaseUrl: document.querySelector<HTMLInputElement>('#url')!,
    taskflowToken: document.querySelector<HTMLInputElement>('#taskflow')!,
    tcsFollowBaseUrl: document.querySelector<HTMLInputElement>('#follow-url')!,
    tcsFollowCollaborator: document.querySelector<HTMLInputElement>('#collaborator')!,
    tmdbCredential: document.querySelector<HTMLInputElement>('#tmdb')!,
    omdbApiKey: document.querySelector<HTMLInputElement>('#omdb')!,
    mdblistApiKey: document.querySelector<HTMLInputElement>('#mdblist')!,
    amuleBaseUrl: document.querySelector<HTMLInputElement>('#amule-url')!,
    amulePassword: document.querySelector<HTMLInputElement>('#amule-password')!,
    prowlarrBaseUrl: document.querySelector<HTMLInputElement>('#prowlarr-url')!,
    prowlarrApiKey: document.querySelector<HTMLInputElement>('#prowlarr')!,
    seerrBaseUrl: document.querySelector<HTMLInputElement>('#seerr-url')!,
    seerrApiKey: document.querySelector<HTMLInputElement>('#seerr-key')!,
  };
}

describe('visible settings form', () => {
  it('rejects an outdated background response before overwriting any draft fields', () => {
    const view=fields();
    const draft=Object.fromEntries(Object.keys(view).map(key=>[key, 'draft-'+key]));
    fillSettingsFields(draft as unknown as Parameters<typeof fillSettingsFields>[0],view);
    const legacy={...draft};
    delete legacy.amuleBaseUrl;
    delete legacy.amulePassword;
    expect(()=>fillSettingsFields(legacy as unknown as Parameters<typeof fillSettingsFields>[0],view)).toThrow('Ricarica');
    expect(readSettingsFields(view)).toEqual(draft);
  });

  it('blocks saving when settings have not loaded or omit fields required by the current form', () => {
    const view=fields();
    expect(()=>assertCompatibleSettingsFields(null,view)).toThrow('Ricarica');
    const legacy=Object.fromEntries(Object.keys(view).filter(key=>!key.startsWith('amule')).map(key=>[key,'']));
    expect(()=>assertCompatibleSettingsFields(legacy,view)).toThrow('Ricarica');
    expect(()=>assertCompatibleSettingsFields(Object.fromEntries(Object.keys(view).map(key=>[key,''])),view)).not.toThrow();
  });

  it('fills every field with the saved value in clear', () => {
    const view = fields();

    fillSettingsFields({
      taskflowBaseUrl: 'https://taskflow.example',
      taskflowToken: 'taskflow-secret',
      tcsFollowBaseUrl: 'https://tcs.example',
      tcsFollowCollaborator: '@test',
      tmdbCredential: 'tmdb-secret',
      omdbApiKey: 'omdb-secret',
      mdblistApiKey: 'mdblist-secret',
      amuleBaseUrl: 'https://amule.example',
      amulePassword: '  exact password  ',
      prowlarrBaseUrl: 'https://prowlarr.example',
      prowlarrApiKey: 'prowlarr-secret',
      seerrBaseUrl: 'https://seerr.example',
      seerrApiKey: 'seerr-secret',
    }, view);

    expect(readSettingsFields(view)).toEqual({
      taskflowBaseUrl: 'https://taskflow.example',
      taskflowToken: 'taskflow-secret',
      tcsFollowBaseUrl: 'https://tcs.example',
      tcsFollowCollaborator: '@test',
      tmdbCredential: 'tmdb-secret',
      omdbApiKey: 'omdb-secret',
      mdblistApiKey: 'mdblist-secret',
      amuleBaseUrl: 'https://amule.example',
      amulePassword: '  exact password  ',
      prowlarrBaseUrl: 'https://prowlarr.example',
      prowlarrApiKey: 'prowlarr-secret',
      seerrBaseUrl: 'https://seerr.example',
      seerrApiKey: 'seerr-secret',
    });
  });

  it('returns empty fields so saving can delete an existing credential', () => {
    const view = fields();
    view.taskflowBaseUrl.value = 'https://taskflow.example';
    view.taskflowToken.value = '';
    view.tmdbCredential.value = '';
    view.omdbApiKey.value = '';
    view.mdblistApiKey.value = '';

    expect(readSettingsFields(view)).toEqual({
      taskflowBaseUrl: 'https://taskflow.example',
      taskflowToken: '',
      tcsFollowBaseUrl: '',
      tcsFollowCollaborator: '',
      tmdbCredential: '',
      omdbApiKey: '',
      mdblistApiKey: '',
      amuleBaseUrl: '',
      amulePassword: '',
      prowlarrBaseUrl: '',
      prowlarrApiKey: '',
      seerrBaseUrl: '',
      seerrApiKey: '',
    });
  });
});
