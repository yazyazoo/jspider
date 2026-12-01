export interface VisibleSettings {
  taskflowBaseUrl: string;
  taskflowToken: string;
  tmdbCredential: string;
  omdbApiKey: string;
  mdblistApiKey: string;
  prowlarrBaseUrl: string;
  prowlarrApiKey: string;
}

export interface SettingsFields {
  taskflowBaseUrl: HTMLInputElement;
  taskflowToken: HTMLInputElement;
  tmdbCredential: HTMLInputElement;
  omdbApiKey: HTMLInputElement;
  mdblistApiKey: HTMLInputElement;
  prowlarrBaseUrl: HTMLInputElement;
  prowlarrApiKey: HTMLInputElement;
}

export function fillSettingsFields(settings: VisibleSettings, fields: SettingsFields): void {
  fields.taskflowBaseUrl.value = settings.taskflowBaseUrl;
  fields.taskflowToken.value = settings.taskflowToken;
  fields.tmdbCredential.value = settings.tmdbCredential;
  fields.omdbApiKey.value = settings.omdbApiKey;
  fields.mdblistApiKey.value = settings.mdblistApiKey;
  fields.prowlarrBaseUrl.value = settings.prowlarrBaseUrl;
  fields.prowlarrApiKey.value = settings.prowlarrApiKey;
}

export function readSettingsFields(fields: SettingsFields): VisibleSettings {
  return {
    taskflowBaseUrl: fields.taskflowBaseUrl.value,
    taskflowToken: fields.taskflowToken.value,
    tmdbCredential: fields.tmdbCredential.value,
    omdbApiKey: fields.omdbApiKey.value,
    mdblistApiKey: fields.mdblistApiKey.value,
    prowlarrBaseUrl: fields.prowlarrBaseUrl.value,
    prowlarrApiKey: fields.prowlarrApiKey.value,
  };
}
