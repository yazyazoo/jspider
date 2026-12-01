interface SettingsPanelOptions {
  panel: HTMLElement;
  opener: HTMLButtonElement;
  close: HTMLButtonElement;
  background: HTMLElement[];
}

export function initializeSettingsPanel({ panel, opener, close, background }: SettingsPanelOptions): () => void {
  const root = panel.ownerDocument;
  const previousInert = new Map<HTMLElement, boolean>();
  const setOpen = (open: boolean): void => {
    if (open === !panel.hidden) return;
    if (open) {
      for (const node of background) {
        previousInert.set(node, node.hasAttribute('inert'));
        node.setAttribute('inert', '');
      }
    } else {
      for (const [node, inert] of previousInert) node.toggleAttribute('inert', inert);
      previousInert.clear();
    }
    panel.hidden = !open;
    opener.setAttribute('aria-expanded', String(open));
    root.body.classList.toggle('settings-open', open);
    (open ? close : opener).focus();
  };
  const toggle = () => setOpen(panel.hidden);
  const dismiss = () => setOpen(false);
  const keydown = (event: KeyboardEvent): void => {
    if (panel.hidden) return;
    if (event.key === 'Escape') { event.preventDefault(); dismiss(); return; }
    if (event.key !== 'Tab') return;
    const controls = [...panel.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), a[href], textarea:not([disabled])')];
    const first = controls[0], last = controls.at(-1);
    if (!first || !last) return;
    if (!panel.contains(root.activeElement) || (!event.shiftKey && root.activeElement === last)) {
      event.preventDefault(); first.focus();
    } else if (event.shiftKey && root.activeElement === first) {
      event.preventDefault(); last.focus();
    }
  };
  const jump = (event: Event): void => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLElement>('[data-settings-jump]');
    const section = button?.dataset.settingsJump ? root.getElementById(button.dataset.settingsJump) : null;
    if (!section || !panel.contains(section)) return;
    section.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    section.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true });
  };
  opener.addEventListener('click', toggle);
  close.addEventListener('click', dismiss);
  root.addEventListener('keydown', keydown);
  panel.addEventListener('click', jump);
  return () => {
    dismiss();
    opener.removeEventListener('click', toggle);
    close.removeEventListener('click', dismiss);
    root.removeEventListener('keydown', keydown);
    panel.removeEventListener('click', jump);
  };
}

export function renderConfigFileLink(linked: boolean, root: ParentNode = document): void {
  const state = root.querySelector<HTMLElement>('#config-file-state')!;
  const button = root.querySelector<HTMLButtonElement>('#link-config')!;
  state.textContent = linked
    ? 'Collegato · config.local.json'
    : 'File non collegato · seleziona config.local.json per abilitare il salvataggio.';
  state.classList.toggle('connected', linked);
  button.textContent = linked ? 'Cambia file' : 'Collega config.local.json';
}
