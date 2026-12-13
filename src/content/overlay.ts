export const OVERLAY_WIDTHS = [420, 520, 650, 780, 900] as const;
export const OVERLAY_STORAGE_KEY = 'jspider.overlayWidth';
const DEFAULT_WIDTH = 650;
const MIN_WIDTH = 320;
const MAX_WIDTH = 900;
const FRAME_MARGIN = 12;
const HANDLE_TOP = 0;
const HOST_ID = 'jspider-overlay-host';
const HANDLE_HOST_ID = 'jspider-overlay-handle-host';

export type OverlayView = 'log' | 'settings';

export interface OverlayOpenOptions {
  view?: OverlayView;
  width?: number;
}

export interface OverlayStorage {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

export interface OverlayStatus {
  open: boolean;
  width: number;
}

export interface OverlayController {
  open(options?: OverlayOpenOptions): Promise<OverlayStatus>;
  reload(): Promise<OverlayStatus>;
  toggle(): Promise<OverlayStatus>;
  resize(width: number): Promise<OverlayStatus>;
  status(): Promise<OverlayStatus>;
  mountHandle(): void;
}

function supportedWidth(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    && value >= MIN_WIDTH && value <= MAX_WIDTH ? Math.round(value) : DEFAULT_WIDTH;
}

export function createOverlayController(
  document: Document,
  runtimeUrl: (path: string) => string,
  storage: OverlayStorage,
): OverlayController {
  let currentWidth = DEFAULT_WIDTH;
  let frame: HTMLIFrameElement | null = null;
  let overlayHost: HTMLDivElement | null = null;
  let visible = false;
  let handleHost: HTMLDivElement | null = null;
  let work: Promise<unknown> = Promise.resolve();

  const readPersistedWidth = async () => {
    const stored = await storage.get(OVERLAY_STORAGE_KEY);
    currentWidth = supportedWidth(stored[OVERLAY_STORAGE_KEY]);
  };

  const state = (): OverlayStatus => ({ open: visible && frame?.isConnected === true, width: currentWidth });
  const positionHandle = (open: boolean) => {
    if (!handleHost) return;
    handleHost.hidden = false;
    const button = handleHost.shadowRoot?.querySelector<HTMLButtonElement>('button');
    if (!button) return;
    button.style.top = open ? `${FRAME_MARGIN + 18}px` : `${HANDLE_TOP}px`;
    button.style.right = open ? `${currentWidth + FRAME_MARGIN}px` : '0px';
    button.style.width = '36px';
    button.style.height = '48px';
    button.style.border = '0';
    button.style.cursor = 'default';
    button.style.outline = 'none';
    button.setAttribute('aria-expanded', String(open));
  };
  const applyWidth = (target: HTMLIFrameElement, width: number) => {
    target.style.width = `${width}px`;
    target.style.maxWidth = 'calc(100vw - 24px)';
  };
  const enqueue = <T>(operation: () => Promise<T>): Promise<T> => {
    const next = work.then(operation, operation);
    work = next.then(() => undefined, () => undefined);
    return next;
  };

  const sidebarUrl = (view?: OverlayView): string => {
    const params = new URLSearchParams({ surface: 'overlay' });
    if (view) params.set('view', view);
    return `${runtimeUrl('sidebar.html')}?${params.toString()}`;
  };

  const openNow = async (options: OverlayOpenOptions = {}): Promise<OverlayStatus> => {
    if (options.width !== undefined) {
      if (!Number.isFinite(options.width) || options.width < MIN_WIDTH || options.width > MAX_WIDTH) {
        throw new Error('Seleziona una larghezza JSpider supportata.');
      }
      currentWidth = options.width;
      await storage.set({ [OVERLAY_STORAGE_KEY]: currentWidth });
    } else if (!visible) {
      await readPersistedWidth();
    }
    if (frame?.isConnected) {
      applyWidth(frame, currentWidth);
      if (options.view) frame.src = sidebarUrl(options.view);
      if (overlayHost) {
        overlayHost.hidden = false;
        overlayHost.style.display = '';
      }
      visible = true;
      positionHandle(true);
      return state();
    }
    document.getElementById(HOST_ID)?.remove();
    const host = document.createElement('div');
    host.id = HOST_ID;
    overlayHost = host;
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = ':host{all:initial}iframe{position:fixed;top:12px;right:12px;height:calc(100vh - 24px);z-index:2147483645;border:1px solid #3b525b;border-radius:18px;box-shadow:0 16px 70px #000a;background:#111d27}';
    frame = document.createElement('iframe');
    frame.title = 'JSpider — versioni, TMDB e TaskFlow';
    frame.src = sidebarUrl(options.view);
    applyWidth(frame, currentWidth);
    shadow.append(style, frame);
    (document.body ?? document.documentElement).append(host);
    visible = true;
    positionHandle(true);
    return state();
  };

  const open = (options: OverlayOpenOptions = {}) => enqueue(() => openNow(options));

  const reload = () => enqueue(async () => {
    overlayHost?.remove();
    overlayHost = null;
    frame = null;
    visible = false;
    return openNow();
  });

  const toggle = () => enqueue(async () => {
    if (visible && frame?.isConnected) {
      if (overlayHost) {
        overlayHost.hidden = true;
        overlayHost.style.display = 'none';
      }
      visible = false;
      positionHandle(false);
      return state();
    }
    return openNow();
  });

  const resize = (width: number) => enqueue(async () => {
    if (!Number.isFinite(width) || width < MIN_WIDTH || width > MAX_WIDTH) {
      throw new Error('Seleziona una larghezza JSpider supportata.');
    }
    currentWidth = width;
    if (frame?.isConnected) applyWidth(frame, width);
    positionHandle(visible && frame?.isConnected === true);
    await storage.set({ [OVERLAY_STORAGE_KEY]: width });
    return state();
  });

  const status = () => enqueue(async () => {
    if (!frame?.isConnected) await readPersistedWidth();
    return state();
  });

  const mountHandle = (): void => {
    document.getElementById(HANDLE_HOST_ID)?.remove();
    const host = document.createElement('div');
    host.id = HANDLE_HOST_ID;
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = ':host{all:initial}button{position:fixed;z-index:2147483646;display:grid;place-items:center;width:36px;height:48px;margin:0;padding:2px 1px 2px 3px;border:0;border-radius:9px 0 0 9px;background:#111d27;box-shadow:none;outline:none;cursor:default;overflow:hidden;touch-action:none;user-select:none}button:hover,button:focus,button:focus-visible{outline:none}img{display:block;width:31px;height:42px;object-fit:contain;pointer-events:none}[data-drag-shield]{position:fixed;inset:0;z-index:2147483647;cursor:default;background:transparent;user-select:none}';
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', 'Apri JSpider');
    button.setAttribute('aria-expanded', 'false');
    button.title = 'Apri JSpider';
    const icon = document.createElement('img');
    icon.src = runtimeUrl('icons/jspider.png');
    icon.alt = '';
    button.append(icon);
    let startX: number | null = null;
    let startWidth = currentWidth;
    let dragged = false;
    let dragShield: HTMLDivElement | null = null;
    const finishDrag = (persist: boolean) => {
      if (startX === null) return;
      dragShield?.removeEventListener('mousemove', mousemove);
      dragShield?.removeEventListener('mouseup', mouseup);
      dragShield?.remove();
      dragShield = null;
      document.defaultView?.removeEventListener('blur', blur);
      startX = null;
      if (persist && dragged) {
        void storage.set({ [OVERLAY_STORAGE_KEY]: currentWidth })
          .catch(error => console.warn('JSpider: larghezza non salvata.', error));
      }
    };
    const mousemove = (event: MouseEvent) => {
      if (startX === null || !frame?.isConnected) return;
      if ((event.buttons & 1) === 0) { finishDrag(true); return; }
      const delta = startX - event.clientX;
      if (Math.abs(delta) > 2) dragged = true;
      currentWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(startWidth + delta)));
      applyWidth(frame, currentWidth);
      positionHandle(true);
    };
    const mouseup = () => {
      const activate = !dragged;
      finishDrag(true);
      if (activate) void toggle();
    };
    const blur = () => finishDrag(true);
    button.addEventListener('mousedown', event => {
      if (event.button !== 0 || !visible || !frame?.isConnected) return;
      event.preventDefault();
      startX = event.clientX;
      startWidth = currentWidth;
      dragged = false;
      dragShield?.remove();
      dragShield = document.createElement('div');
      dragShield.dataset.dragShield = '';
      dragShield.style.cursor = 'default';
      dragShield.addEventListener('mousemove', mousemove);
      dragShield.addEventListener('mouseup', mouseup);
      shadow.append(dragShield);
      document.defaultView?.addEventListener('blur', blur);
    });
    button.addEventListener('click', () => {
      void toggle().catch(error => console.error('Apertura JSpider non riuscita:', error));
    });
    shadow.append(style, button);
    (document.body ?? document.documentElement).append(host);
    handleHost = host;
    positionHandle(visible && frame?.isConnected === true);
  };

  return { open, reload, toggle, resize, status, mountHandle };
}
