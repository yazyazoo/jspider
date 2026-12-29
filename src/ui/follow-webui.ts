import { DEFAULT_FOLLOW_WEBUI_URL } from '../domain/follow-url';

interface FollowWebUiView {
  home: HTMLElement;
  panel: HTMLElement;
  button: HTMLButtonElement;
  frame: HTMLIFrameElement;
}

export function initializeFollowWebUi(
  { home, panel, button, frame }: FollowWebUiView,
  loadBaseUrl: () => Promise<string>,
  reportError: (message: string) => void,
): void {
  button.addEventListener('click', async () => {
    if (!panel.hidden) {
      panel.hidden = true;
      frame.removeAttribute('src');
      home.hidden = false;
      button.textContent = 'Apri WebUI Follow';
      return;
    }

    button.disabled = true;
    try {
      reportError('');
      frame.src = await loadBaseUrl() || DEFAULT_FOLLOW_WEBUI_URL;
      home.hidden = true;
      panel.hidden = false;
      button.textContent = 'Torna a JSpider';
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Configurazione non disponibile.';
      reportError(`WebUI Follow non disponibile: ${message}`);
    } finally {
      button.disabled = false;
    }
  });
}
