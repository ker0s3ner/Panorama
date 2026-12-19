import { msg, t } from '../i18n/index.js';

export const MOBILE_TABS = Object.freeze([
  { sheet: 'layers', label: msg('Layers'), icon: '▤' },
  { sheet: 'cameras', label: msg('Cameras'), icon: '▣' },
  { sheet: 'context', label: msg('Context'), icon: '◎' },
  { sheet: 'search', label: msg('Search'), icon: '⌕' },
  { sheet: 'more', label: msg('More'), icon: '•••' },
]);

export const MOBILE_SHEET_PANELS = Object.freeze({
  layers: ['data-panel', 'utilities-panel', 'scene-panel'],
  cameras: ['cctv-panel', 'street-level-panel'],
  context: ['global-context-panel', 'weather-panel', 'recent-imagery-panel'],
  search: ['location-bar'],
  more: ['control-panel', 'pp-toggles'],
});

export function sheetForPanelId(id) {
  return (
    Object.keys(MOBILE_SHEET_PANELS).find((sheet) =>
      MOBILE_SHEET_PANELS[sheet].includes(id),
    ) ?? null
  );
}

export function nextSheet(current, requested) {
  if (!Object.hasOwn(MOBILE_SHEET_PANELS, requested)) return null;
  return current === requested ? null : requested;
}

/** Present the existing panels in narrow windows without saving layout changes. */
export function initMobileNavigation({
  documentRef = document,
  windowRef = window,
  setPanelCollapsed,
}) {
  const body = documentRef.body;
  const media = windowRef.matchMedia('(max-width: 720px)');
  const bar = documentRef.createElement('nav');
  bar.id = 'mobile-tab-bar';
  bar.setAttribute('aria-label', t('Workspace navigation'));
  const backdrop = documentRef.createElement('div');
  backdrop.id = 'mobile-sheet-backdrop';
  backdrop.hidden = true;
  backdrop.setAttribute('aria-hidden', 'true');
  const buttons = new Map();
  for (const { sheet, label, icon } of MOBILE_TABS) {
    const button = documentRef.createElement('button');
    button.type = 'button';
    button.className = 'mobile-tab';
    button.dataset.mobileSheet = sheet;
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', MOBILE_SHEET_PANELS[sheet].join(' '));
    const glyph = documentRef.createElement('span');
    glyph.className = 'mobile-tab-icon';
    glyph.setAttribute('aria-hidden', 'true');
    glyph.textContent = icon;
    const caption = documentRef.createElement('span');
    caption.textContent = t(label);
    button.append(glyph, caption);
    bar.append(button);
    buttons.set(sheet, button);
  }
  body.append(backdrop, bar);
  let sheet = null;
  let disposed = false;
  const borrowed = new Set();
  const options = { persist: false, syncShare: false };
  const setOpen = (id, open) => setPanelCollapsed(id, !open, options);
  const blocked = () =>
    ['cockpit-mode', 'recording-mode', 'ui-clean-view'].some((name) =>
      body.classList.contains(name),
    );

  function close(restoreFocus = false) {
    if (!sheet) return;
    const previous = sheet;
    sheet = null;
    delete body.dataset.mobileSheet;
    backdrop.hidden = true;
    buttons.get(previous)?.setAttribute('aria-expanded', 'false');
    for (const id of borrowed) {
      const panel = documentRef.getElementById(id);
      if (panel && !panel.classList.contains('collapsed')) setOpen(id, false);
    }
    borrowed.clear();
    if (restoreFocus && media.matches && !blocked())
      buttons.get(previous)?.focus();
  }

  function focusSheet() {
    const selector =
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';
    for (const id of MOBILE_SHEET_PANELS[sheet] ?? []) {
      const panel = documentRef.getElementById(id);
      if (!panel) continue;
      for (const control of panel.querySelectorAll(selector)) {
        if (control.closest('[hidden], [aria-hidden="true"]')) continue;
        if (!control.getClientRects().length) continue;
        control.focus({ preventScroll: true });
        return;
      }
    }
  }

  function open(requested, keyboard = false) {
    if (disposed || !media.matches || blocked()) return;
    const next = nextSheet(sheet, requested);
    close(false);
    if (!next) return;
    sheet = next;
    body.dataset.mobileSheet = sheet;
    backdrop.hidden = false;
    buttons.get(sheet)?.setAttribute('aria-expanded', 'true');
    for (const id of MOBILE_SHEET_PANELS[sheet]) {
      const panel = documentRef.getElementById(id);
      if (panel && !panel.hidden && panel.classList.contains('collapsed')) {
        borrowed.add(id);
        setOpen(id, true);
      }
    }
    if (sheet === 'search')
      documentRef.getElementById('location-search')?.focus();
    else if (keyboard) focusSheet();
  }

  function onClick(event) {
    const tab = event.target.closest?.('.mobile-tab');
    if (tab && bar.contains(tab)) {
      open(tab.dataset.mobileSheet, event.detail === 0);
      if (!sheet) buttons.get(tab.dataset.mobileSheet)?.focus();
      return;
    }
    if (event.target === backdrop) close(true);
    // A user disclosure choice supersedes our temporary expansion.
    const toggle = event.target.closest?.('.panel-collapse-btn');
    const panel = toggle?.closest('[data-panel-id]');
    if (panel) borrowed.delete(panel.id);
  }
  function onKey(event) {
    if (event.key === 'Escape' && sheet && !event.defaultPrevented) {
      event.preventDefault();
      close(true);
    }
  }
  function onMedia() {
    body.classList.toggle('mobile-shell', media.matches);
    if (!media.matches) close(false);
  }
  const observer = new windowRef.MutationObserver(() => {
    if (blocked()) close(false);
  });
  observer.observe(body, { attributes: true, attributeFilter: ['class'] });
  documentRef.addEventListener('click', onClick);
  documentRef.addEventListener('keydown', onKey);
  media.addEventListener('change', onMedia);
  onMedia();
  return {
    getSheet: () => sheet,
    close: () => close(true),
    destroy() {
      if (disposed) return;
      disposed = true;
      close(false);
      observer.disconnect();
      media.removeEventListener('change', onMedia);
      documentRef.removeEventListener('click', onClick);
      documentRef.removeEventListener('keydown', onKey);
      body.classList.remove('mobile-shell');
      bar.remove();
      backdrop.remove();
    },
  };
}
