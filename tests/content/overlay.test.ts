// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createOverlayController,
  OVERLAY_STORAGE_KEY,
  OVERLAY_WIDTHS,
} from '../../src/content/overlay';

function storage(initial: unknown = undefined) {
  const values: Record<string, unknown> = initial === undefined
    ? {} : { [OVERLAY_STORAGE_KEY]: initial };
  return {
    values,
    async get(key: string) { return { [key]: values[key] }; },
    async set(items: Record<string, unknown>) { Object.assign(values, items); },
  };
}

beforeEach(() => { document.body.replaceChildren(); });

describe('JSpider page overlay', () => {
  it('opens from the handle, then keeps it attached high on the sidebar left edge', async () => {
    const saved = storage(520);
    const overlay = createOverlayController(
      document,
      (path) => `chrome-extension://jspider/${path}`,
      saved,
    ) as ReturnType<typeof createOverlayController> & { mountHandle(): void };

    expect(typeof overlay.mountHandle).toBe('function');
    overlay.mountHandle();
    const handleHost = document.getElementById('jspider-overlay-handle-host');
    const handle = handleHost?.shadowRoot?.querySelector<HTMLButtonElement>('button');
    const icon = handle?.querySelector<HTMLImageElement>('img');
    expect(handle?.getAttribute('aria-label')).toBe('Apri JSpider');
    expect(icon?.src).toBe('chrome-extension://jspider/icons/jspider.png');
    expect(handle?.style.top).toBe('0px');
    expect(handle?.style.right).toBe('0px');
    expect(handle?.style.width).toBe('36px');
    expect(handle?.style.height).toBe('48px');
    expect(handle?.style.cursor).toBe('default');
    expect(handle?.style.outline).toBe('none');

    handle?.click();
    await vi.waitFor(() => expect(document.getElementById('jspider-overlay-host')).not.toBeNull());
    expect(document.getElementById('jspider-overlay-host')?.shadowRoot
      ?.querySelector<HTMLIFrameElement>('iframe')?.style.width).toBe('520px');
    expect(handleHost?.hidden).toBe(false);
    expect(handle?.style.right).toBe('532px');
    expect(handle?.style.top).toBe('30px');
    expect(handle?.style.border).toBe('0px');
  });

  it('resizes continuously while the handle is dragged and persists on mouse release', async () => {
    const saved = storage(520);
    const overlay = createOverlayController(document, (path) => path, saved);
    overlay.mountHandle();
    await overlay.open();
    const handle = document.getElementById('jspider-overlay-handle-host')
      ?.shadowRoot?.querySelector<HTMLButtonElement>('button');
    const frame = document.getElementById('jspider-overlay-host')
      ?.shadowRoot?.querySelector<HTMLIFrameElement>('iframe');

    handle?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, clientX: 600 }));
    const root = handle?.getRootNode();
    const shield = root instanceof ShadowRoot
      ? root.querySelector<HTMLElement>('[data-drag-shield]') : null;
    expect(shield?.style.cursor).toBe('default');
    shield?.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, buttons: 1, clientX: 480 }));
    expect(frame?.style.width).toBe('640px');
    expect(handle?.style.right).toBe('652px');
    expect(saved.values[OVERLAY_STORAGE_KEY]).toBe(520);
    shield?.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0, clientX: 480 }));
    await vi.waitFor(() => expect(saved.values[OVERLAY_STORAGE_KEY]).toBe(640));
  });

  it('stops resizing as soon as the left mouse button is no longer pressed', async () => {
    const saved = storage(520);
    const overlay = createOverlayController(document, (path) => path, saved);
    overlay.mountHandle();
    await overlay.open();
    const handle = document.getElementById('jspider-overlay-handle-host')
      ?.shadowRoot?.querySelector<HTMLButtonElement>('button');
    const frame = document.getElementById('jspider-overlay-host')
      ?.shadowRoot?.querySelector<HTMLIFrameElement>('iframe');

    handle?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, clientX: 600 }));
    const root = handle?.getRootNode();
    const shield = root instanceof ShadowRoot
      ? root.querySelector<HTMLElement>('[data-drag-shield]') : null;
    expect(shield).not.toBeNull();
    shield?.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, buttons: 1, clientX: 560 }));
    expect(frame?.style.width).toBe('560px');
    shield?.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, buttons: 0, clientX: 480 }));
    expect(frame?.style.width).toBe('560px');
    expect(root instanceof ShadowRoot
      ? root.querySelector('[data-drag-shield]') : null).toBeNull();
    document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, buttons: 0, clientX: 300 }));
    expect(frame?.style.width).toBe('560px');
  });

  it('opens a requested sidebar section and applies a requested supported width', async () => {
    const saved = storage(650);
    const overlay = createOverlayController(document, (path) => path, saved) as
      ReturnType<typeof createOverlayController> & {
        open(options?: { view?: 'log' | 'settings'; width?: number }): Promise<{ open: boolean; width: number }>;
      };

    expect(typeof overlay.open).toBe('function');
    await expect(overlay.open({ view: 'settings', width: 780 }))
      .resolves.toEqual({ open: true, width: 780 });
    const frame = document.getElementById('jspider-overlay-host')?.shadowRoot
      ?.querySelector<HTMLIFrameElement>('iframe');
    expect(frame?.src).toContain('sidebar.html?surface=overlay&view=settings');
    expect(frame?.style.width).toBe('780px');
    expect(saved.values[OVERLAY_STORAGE_KEY]).toBe(780);
  });

  it('collapses and reopens the same iframe without losing acquired state', async () => {
    const saved = storage(780);
    const overlay = createOverlayController(
      document,
      (path) => `chrome-extension://jspider/${path}`,
      saved,
    );

    await expect(overlay.toggle()).resolves.toEqual({ open: true, width: 780 });
    const host = document.getElementById('jspider-overlay-host');
    const frame = host?.shadowRoot?.querySelector('iframe');
    expect(frame?.src).toBe('chrome-extension://jspider/sidebar.html?surface=overlay');
    expect(frame?.style.width).toBe('780px');
    expect(frame?.style.maxWidth).toBe('calc(100vw - 24px)');
    frame?.setAttribute('data-acquired-state', 'keep');

    await expect(overlay.toggle()).resolves.toEqual({ open: false, width: 780 });
    expect(document.getElementById('jspider-overlay-host')).toBe(host);
    expect(host?.hidden).toBe(true);
    expect(host?.style.display).toBe('none');
    await expect(overlay.toggle()).resolves.toEqual({ open: true, width: 780 });
    expect(host?.hidden).toBe(false);
    expect(host?.style.display).toBe('');
    expect(host?.shadowRoot?.querySelector('iframe')).toBe(frame);
    expect(frame?.getAttribute('data-acquired-state')).toBe('keep');
  });

  it('reloads with a new iframe when requested by the extension icon', async () => {
    const overlay = createOverlayController(document, (path) => path, storage(650)) as
      ReturnType<typeof createOverlayController> & { reload(): Promise<{ open: boolean; width: number }> };
    await overlay.open();
    const first = document.getElementById('jspider-overlay-host')?.shadowRoot?.querySelector('iframe');
    first?.setAttribute('data-acquired-state', 'discard');
    expect(typeof overlay.reload).toBe('function');

    await expect(overlay.reload()).resolves.toEqual({ open: true, width: 650 });
    const second = document.getElementById('jspider-overlay-host')?.shadowRoot?.querySelector('iframe');
    expect(second).not.toBe(first);
    expect(second?.hasAttribute('data-acquired-state')).toBe(false);
  });

  it('uses a simple handle click to collapse and restore the preserved iframe', async () => {
    const overlay = createOverlayController(document, (path) => path, storage(520));
    overlay.mountHandle();
    await overlay.open();
    const host = document.getElementById('jspider-overlay-host');
    const frame = host?.shadowRoot?.querySelector('iframe');
    frame?.setAttribute('data-acquired-state', 'keep');
    const handle = document.getElementById('jspider-overlay-handle-host')
      ?.shadowRoot?.querySelector<HTMLButtonElement>('button');

    handle?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, clientX: 600 }));
    const root = handle?.getRootNode();
    const shield = root instanceof ShadowRoot
      ? root.querySelector<HTMLElement>('[data-drag-shield]') : null;
    shield?.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0, clientX: 600 }));
    await expect(overlay.status()).resolves.toEqual({ open: false, width: 520 });
    expect(host?.hidden).toBe(true);
    expect(host?.style.display).toBe('none');

    handle?.click();
    await expect(overlay.status()).resolves.toEqual({ open: true, width: 520 });
    expect(host?.hidden).toBe(false);
    expect(host?.style.display).toBe('');
    expect(host?.shadowRoot?.querySelector('iframe')).toBe(frame);
    expect(frame?.getAttribute('data-acquired-state')).toBe('keep');
  });

  it('falls back to 650px when storage contains an unsupported width', async () => {
    const overlay = createOverlayController(document, (path) => path, storage(999));
    await expect(overlay.toggle()).resolves.toEqual({ open: true, width: 650 });
  });

  it('restores a custom width saved by dragging', async () => {
    const overlay = createOverlayController(document, (path) => path, storage(615));
    await expect(overlay.toggle()).resolves.toEqual({ open: true, width: 615 });
  });

  it('serializes rapid toggles so the second click closes the first overlay', async () => {
    const overlay = createOverlayController(document, (path) => path, storage());
    const first = overlay.toggle();
    const second = overlay.toggle();
    await expect(first).resolves.toEqual({ open: true, width: 650 });
    await expect(second).resolves.toEqual({ open: false, width: 650 });
    expect(document.getElementById('jspider-overlay-host')?.hidden).toBe(true);
  });

  it('resizes immediately within the draggable range and retains the five menu presets', async () => {
    const saved = storage();
    const overlay = createOverlayController(document, (path) => path, saved);
    await overlay.toggle();

    await expect(overlay.resize(900)).resolves.toEqual({ open: true, width: 900 });
    expect(saved.values[OVERLAY_STORAGE_KEY]).toBe(900);
    const frame = document.getElementById('jspider-overlay-host')?.shadowRoot?.querySelector('iframe');
    expect(frame?.style.width).toBe('900px');
    expect(frame?.style.maxWidth).toBe('calc(100vw - 24px)');
    await expect(overlay.resize(700)).resolves.toEqual({ open: true, width: 700 });
    await expect(overlay.resize(200)).rejects.toThrow('larghezza');
    expect(OVERLAY_WIDTHS).toEqual([420, 520, 650, 780, 900]);
  });

  it('rereads the persisted width when an older tab reopens its overlay', async () => {
    const shared = storage(650);
    const firstTab = createOverlayController(document, (path) => path, shared);
    await firstTab.toggle();
    await firstTab.toggle();

    const otherDocument = document.implementation.createHTMLDocument('second tab');
    const secondTab = createOverlayController(otherDocument, (path) => path, shared);
    await secondTab.resize(900);

    await expect(firstTab.toggle()).resolves.toEqual({ open: true, width: 900 });
  });
});
