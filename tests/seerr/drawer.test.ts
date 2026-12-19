// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { initializeSeerrDrawer, type SeerrDrawerPorts } from '../../src/seerr/drawer';
import type { SeerrRequestItem, SeerrRequestPage } from '../../src/seerr/contracts';

const item = (requestId: number, overrides: Partial<SeerrRequestItem> = {}): SeerrRequestItem => ({
  requestId,
  tmdbId: 1000 + requestId,
  mediaKind: 'tv',
  title: `Serie ${requestId}`,
  year: '2026',
  posterUrl: `https://image.tmdb.org/t/p/w342/${requestId}.jpg`,
  status: 'Da approvare',
  canApprove: true,
  itemUrl: `https://seer.example/tv/${1000 + requestId}`,
  ...overrides,
});

const page = (items: SeerrRequestItem[], offset = 0, total = items.length): SeerrRequestPage => ({
  items, offset, total, limit: 20,
});

function setup(overrides: Partial<SeerrDrawerPorts> = {}) {
  const ports: SeerrDrawerPorts = {
    connection: vi.fn(async () => ({ baseUrl: 'https://seer.example', configured: true })),
    hasAccess: vi.fn(async () => true),
    requestAccess: vi.fn(async () => true),
    list: vi.fn(async () => page([item(1)])),
    approve: vi.fn(async () => undefined),
    openItem: vi.fn(),
    openSearch: vi.fn(),
    ...overrides,
  };
  const controller = initializeSeerrDrawer(document, ports);
  return { ports, controller };
}

beforeEach(() => { document.body.replaceChildren(); localStorage.clear(); });

it('creates one closed Seer drawer with the Jellyseerr filters and pending selected', async () => {
  const { ports } = setup();
  const handle = document.querySelector<HTMLButtonElement>('.seerr-handle')!;
  const drawer = document.querySelector<HTMLElement>('.seerr-drawer')!;
  expect(handle.textContent).toBe('Seer');
  expect(drawer.hidden).toBe(true);
  expect(handle.style.top).toBe('0px');
  expect(handle.style.right).toBe('0px');
  const select = document.querySelector<HTMLSelectElement>('.seerr-filter')!;
  expect([...select.options].map(option => option.value)).toEqual([
    'all', 'approved', 'available', 'pending', 'processing', 'unavailable', 'failed', 'deleted',
  ]);
  expect(select.value).toBe('pending');
  expect(handle.disabled).toBe(false);
  expect(ports.list).not.toHaveBeenCalled();
});

it('loads pending requests only when opened and renders safe card actions', async () => {
  const openItem = vi.fn(), openSearch = vi.fn();
  const { ports } = setup({ openItem, openSearch });
  const handle = document.querySelector<HTMLButtonElement>('.seerr-handle')!;
  const drawer = document.querySelector<HTMLElement>('.seerr-drawer')!;
  handle.click();
  await vi.waitFor(() => expect(ports.list).toHaveBeenCalledWith('pending', 0));
  expect(drawer.style.width).toBe('430px');
  expect(handle.style.top).toBe('18px');
  expect(handle.style.right).toBe('430px');
  const card = document.querySelector<HTMLElement>('[data-seerr-request-id="1"]')!;
  expect(card.textContent).toContain('Serie 1');
  expect(card.textContent).toContain('Da approvare');
  expect(card.querySelector('.seerr-approve')).not.toBeNull();
  card.querySelector<HTMLAnchorElement>('.seerr-title')!.click();
  expect(openItem).toHaveBeenCalledWith('https://seer.example/tv/1001');
  card.querySelector<HTMLButtonElement>('.seerr-search')!.click();
  expect(openSearch).toHaveBeenCalledWith(expect.objectContaining({ requestId: 1, tmdbId: 1001 }));
});

it('closes from the attached handle, preserves loaded data, and reopens without another request', async () => {
  const { ports } = setup();
  const handle = document.querySelector<HTMLButtonElement>('.seerr-handle')!;
  const drawer = document.querySelector<HTMLElement>('.seerr-drawer')!;
  handle.click();
  await vi.waitFor(() => expect(ports.list).toHaveBeenCalledOnce());
  handle.click();
  expect(drawer.hidden).toBe(true);
  expect(handle.style.top).toBe('0px');
  expect(handle.style.right).toBe('0px');
  handle.click();
  expect(drawer.hidden).toBe(false);
  expect(document.querySelector('[data-seerr-request-id="1"]')).not.toBeNull();
  await Promise.resolve();
  expect(ports.list).toHaveBeenCalledOnce();
});

it('resizes from the attached handle while dragging and remembers the width', async () => {
  setup();
  const handle = document.querySelector<HTMLButtonElement>('.seerr-handle')!;
  const drawer = document.querySelector<HTMLElement>('.seerr-drawer')!;
  handle.click();
  await vi.waitFor(() => expect(document.querySelector('.seerr-card')).not.toBeNull());
  handle.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, clientX: 600 }));
  const shield = document.querySelector<HTMLElement>('.seerr-drag-shield')!;
  expect(shield).not.toBeNull();
  shield.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, buttons: 1, clientX: 500 }));
  expect(drawer.style.width).toBe('530px');
  expect(handle.style.right).toBe('530px');
  shield.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0, clientX: 500 }));
  expect(localStorage.getItem('jspider.seerrDrawerWidth')).toBe('530');
});

it('reloads filters, appends the next page, and removes duplicate request ids', async () => {
  const list = vi.fn(async (_filter: string, offset: number) => offset === 0
    ? page([item(1), item(2)], 0, 3)
    : page([item(2), item(3)], 20, 3));
  const { ports } = setup({ list });
  const handle = document.querySelector<HTMLButtonElement>('.seerr-handle')!;
  handle.click();
  await vi.waitFor(() => expect(document.querySelectorAll('.seerr-card')).toHaveLength(2));
  document.querySelector<HTMLButtonElement>('.seerr-more')!.click();
  await vi.waitFor(() => expect(ports.list).toHaveBeenLastCalledWith('pending', 20));
  expect(document.querySelectorAll('.seerr-card')).toHaveLength(3);
  const filter = document.querySelector<HTMLSelectElement>('.seerr-filter')!;
  filter.value = 'approved';
  filter.dispatchEvent(new Event('change'));
  await vi.waitFor(() => expect(ports.list).toHaveBeenLastCalledWith('approved', 0));
});

it('requests missing permission from the handle click and remains retryable when denied', async () => {
  const list = vi.fn(), requestAccess = vi.fn(async () => false);
  const { ports } = setup({ hasAccess: vi.fn(async () => false), requestAccess, list });
  const handle = document.querySelector<HTMLButtonElement>('.seerr-handle')!;
  handle.click();
  await vi.waitFor(() => expect(document.querySelector<HTMLButtonElement>('.seerr-authorize')!.hidden).toBe(false));
  document.querySelector<HTMLButtonElement>('.seerr-authorize')!.click();
  expect(requestAccess).toHaveBeenCalledOnce();
  await vi.waitFor(() => expect(document.querySelector('.seerr-error')?.textContent).toContain('non concesso'));
  expect(list).not.toHaveBeenCalled();
  expect(handle.disabled).toBe(false);
  document.querySelector<HTMLButtonElement>('.seerr-authorize')!.click();
  expect(ports.requestAccess).toHaveBeenCalledTimes(2);
});

it('prevents duplicate approvals, reloads the current filter, and reports failures inline', async () => {
  let rejectApproval = false;
  let finish: (() => void) | undefined;
  const approve = vi.fn(() => rejectApproval
    ? Promise.reject(new Error('Approvazione non riuscita'))
    : new Promise<void>(resolve => { finish = resolve; }));
  const list = vi.fn(async () => page([item(1)]));
  setup({ approve, list });
  const handle = document.querySelector<HTMLButtonElement>('.seerr-handle')!;
  handle.click();
  await vi.waitFor(() => expect(document.querySelector('.seerr-approve')).not.toBeNull());
  const approveButton = document.querySelector<HTMLButtonElement>('.seerr-approve')!;
  approveButton.click(); approveButton.click();
  expect(approve).toHaveBeenCalledOnce();
  finish?.();
  await vi.waitFor(() => expect(list).toHaveBeenCalledTimes(2));

  rejectApproval = true;
  const current = document.querySelector<HTMLButtonElement>('.seerr-approve')!;
  current.click();
  await vi.waitFor(() => expect(document.querySelector('.seerr-card-error')?.textContent).toContain('non riuscita'));
  expect(list).toHaveBeenCalledTimes(2);
});
