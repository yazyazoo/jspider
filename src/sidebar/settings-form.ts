export interface VisibleSettings {
  tcsFollowBaseUrl: string;
  tcsFollowCollaborator: string;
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

export interface SettingsFields {
  tcsFollowBaseUrl: HTMLInputElement;
  tcsFollowCollaborator: HTMLInputElement;
  taskflowBaseUrl: HTMLInputElement;
  taskflowToken: HTMLInputElement;
  tmdbCredential: HTMLInputElement;
  omdbApiKey: HTMLInputElement;
  mdblistApiKey: HTMLInputElement;
  amuleBaseUrl: HTMLInputElement;
  amulePassword: HTMLInputElement;
  prowlarrBaseUrl: HTMLInputElement;
  prowlarrApiKey: HTMLInputElement;
  seerrBaseUrl: HTMLInputElement;
  seerrApiKey: HTMLInputElement;
}

export function assertCompatibleSettingsFields(settings: unknown, fields: SettingsFields): asserts settings is VisibleSettings {
  const values = settings as Record<string, unknown> | null;
  if (!values || typeof values !== 'object'
      || Object.keys(fields).some(key => typeof values[key] !== 'string')) {
    throw new Error('La pagina JSpider e il background non sono allineati. Ricarica JSpider nella pagina Estensioni del browser, poi aggiorna la pagina del sito e riapri JSpider. I valori digitati non sono stati sostituiti.');
  }
}

export function fillSettingsFields(settings: VisibleSettings, fields: SettingsFields): void {
  assertCompatibleSettingsFields(settings, fields);
  fields.tcsFollowBaseUrl.value = settings.tcsFollowBaseUrl;
  fields.tcsFollowCollaborator.value = settings.tcsFollowCollaborator;
  fields.taskflowBaseUrl.value = settings.taskflowBaseUrl;
  fields.taskflowToken.value = settings.taskflowToken;
  fields.tmdbCredential.value = settings.tmdbCredential;
  fields.omdbApiKey.value = settings.omdbApiKey;
  fields.mdblistApiKey.value = settings.mdblistApiKey;
  fields.amuleBaseUrl.value = settings.amuleBaseUrl;
  fields.amulePassword.value = settings.amulePassword;
  fields.prowlarrBaseUrl.value = settings.prowlarrBaseUrl;
  fields.prowlarrApiKey.value = settings.prowlarrApiKey;
  fields.seerrBaseUrl.value = settings.seerrBaseUrl;
  fields.seerrApiKey.value = settings.seerrApiKey;
}

export function readSettingsFields(fields: SettingsFields): VisibleSettings {
  return {
    tcsFollowBaseUrl: fields.tcsFollowBaseUrl.value,
    tcsFollowCollaborator: fields.tcsFollowCollaborator.value,
    taskflowBaseUrl: fields.taskflowBaseUrl.value,
    taskflowToken: fields.taskflowToken.value,
    tmdbCredential: fields.tmdbCredential.value,
    omdbApiKey: fields.omdbApiKey.value,
    mdblistApiKey: fields.mdblistApiKey.value,
    amuleBaseUrl: fields.amuleBaseUrl.value,
    amulePassword: fields.amulePassword.value,
    prowlarrBaseUrl: fields.prowlarrBaseUrl.value,
    prowlarrApiKey: fields.prowlarrApiKey.value,
    seerrBaseUrl: fields.seerrBaseUrl.value,
    seerrApiKey: fields.seerrApiKey.value,
  };
}
