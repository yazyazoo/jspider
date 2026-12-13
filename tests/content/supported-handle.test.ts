// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://titanhd.space/catalogo/14481"}
import { beforeAll, describe, expect, it, vi } from 'vitest';

beforeAll(async () => {
  vi.stubGlobal('chrome', {
    runtime: {
      getURL: (path: string) => `chrome-extension://test/${path}`,
      onMessage: { addListener: vi.fn() },
    },
    storage: {
      local: {
        get: vi.fn(async () => ({})),
        set: vi.fn(async () => undefined),
      },
    },
  });
  await import('../../src/content/index');
});

describe('supported article handle', () => {
  it('mounts the JSpider handle on a supported article', () => {
    const handle = document.getElementById('jspider-overlay-handle-host')
      ?.shadowRoot?.querySelector('button');
    expect(handle?.getAttribute('aria-label')).toBe('Apri JSpider');
  });
});
