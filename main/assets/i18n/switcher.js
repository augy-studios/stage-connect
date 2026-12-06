// Language switcher: a button (§7) and a listbox modal (§8).
import { t, getLocale, getLocales, setLocale, onChange } from './i18n.js';

let modal = null;
let opener = null;
let typed = '';
let typedTimer = null;

function globe() {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>';
}

function current() {
  return getLocales().find((l) => l.code === getLocale()) || getLocales()[0];
}

function renderButton(button) {
  const entry = current();
  const compact = button.dataset.compact === 'true';
  const label = compact ? entry.code.split('-')[0].toUpperCase() : entry.name;
  button.innerHTML = `${globe()}<span class="lang-btn-label" lang="${entry.code}"></span>`;
  button.querySelector('.lang-btn-label').textContent = label;
  button.setAttribute('aria-label', t('a11y.language-switcher', { language: entry.name }));
  button.title = t('a11y.language-switcher', { language: entry.name });
}

function buildModal() {
  modal = document.createElement('div');
  modal.className = 'modal-backdrop hidden lang-modal';
  modal.id = 'langModal';
  modal.innerHTML = `
    <div class="modal glass" role="dialog" aria-modal="true" aria-labelledby="lang-title">
      <div class="modal-head">
        <h2 id="lang-title" data-i18n="language.modal.title"></h2>
        <button class="icon-btn small" type="button" data-lang-close data-i18n-attr="aria-label:common.close">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <ul class="lang-list" role="listbox" aria-labelledby="lang-title"></ul>
    </div>`;
  document.body.appendChild(modal);
  modal.querySelector('h2').textContent = t('language.modal.title');
  modal.querySelector('[data-lang-close]').setAttribute('aria-label', t('common.close'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal || e.target.closest('[data-lang-close]')) close();
    const row = e.target.closest('[data-locale]');
    if (row) choose(row.dataset.locale);
  });
  modal.addEventListener('keydown', onKey);
}

function rows() { return [...modal.querySelectorAll('[role="option"]')]; }

function renderList() {
  const list = modal.querySelector('.lang-list');
  list.innerHTML = '';
  for (const l of getLocales()) {
    const li = document.createElement('li');
    const on = l.code === getLocale();
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', String(on));
    li.dataset.locale = l.code;
    li.lang = l.code;
    li.dir = l.dir;
    li.tabIndex = on ? 0 : -1;
    li.className = 'lang-row';
    li.innerHTML = '<span class="lang-row-name"></span><span class="lang-row-check" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span>';
    li.querySelector('.lang-row-name').textContent = l.name;
    list.appendChild(li);
  }
}

function focusRow(i) {
  const all = rows();
  const row = all[(i + all.length) % all.length];
  all.forEach((r) => { r.tabIndex = r === row ? 0 : -1; });
  row.focus();
}

function onKey(e) {
  const all = rows();
  const i = all.indexOf(document.activeElement);
  if (e.key === 'Escape') { e.preventDefault(); close(); return; }
  if (e.key === 'Tab') {
    // Trap focus between the close button and the list.
    const focusables = [modal.querySelector('[data-lang-close]'), all.find((r) => r.tabIndex === 0)];
    const at = focusables.indexOf(document.activeElement);
    e.preventDefault();
    focusables[(at + (e.shiftKey ? -1 : 1) + focusables.length) % focusables.length].focus();
    return;
  }
  if (i < 0) return;
  if (e.key === 'ArrowDown') { e.preventDefault(); focusRow(i + 1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); focusRow(i - 1); }
  else if (e.key === 'Home') { e.preventDefault(); focusRow(0); }
  else if (e.key === 'End') { e.preventDefault(); focusRow(all.length - 1); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(all[i].dataset.locale); }
  else if (e.key.length === 1 && /\S/.test(e.key)) {
    clearTimeout(typedTimer);
    typed += e.key.toLowerCase();
    typedTimer = setTimeout(() => { typed = ''; }, 700);
    const start = typed.length === 1 ? i + 1 : i;
    for (let n = 0; n < all.length; n++) {
      const row = all[(start + n) % all.length];
      if (row.textContent.toLowerCase().startsWith(typed)) { focusRow(all.indexOf(row)); break; }
    }
  }
}

function setBackgroundInert(on) {
  for (const el of document.body.children) {
    if (el === modal || el.id === 'toast-container') continue;
    if ('inert' in el) el.inert = on;
    else if (on) el.setAttribute('aria-hidden', 'true');
    else el.removeAttribute('aria-hidden');
  }
}

function open(button) {
  if (!modal) buildModal();
  opener = button;
  renderList();
  modal.classList.remove('hidden');
  document.body.classList.add('modal-open');
  document.querySelectorAll('[data-language-switcher] button').forEach((b) => b.setAttribute('aria-expanded', 'true'));
  setBackgroundInert(true);
  const selected = rows().find((r) => r.getAttribute('aria-selected') === 'true');
  (selected || rows()[0]).focus();
}

function close() {
  if (!modal || modal.classList.contains('hidden')) return;
  modal.classList.add('hidden');
  setBackgroundInert(false);
  if (!document.querySelector('.modal-backdrop:not(.hidden)')) document.body.classList.remove('modal-open');
  document.querySelectorAll('[data-language-switcher] button').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  if (opener) opener.focus();
}

function choose(code) {
  close();
  setLocale(code);
}

// Renders the button into an empty [data-language-switcher] element. Its
// class comes from data-button-class, so it can be a topbar button or a
// glass tray button.
export function mountSwitcher(host) {
  if (!host) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = host.dataset.buttonClass || 'btn btn-ghost lang-btn';
  button.dataset.compact = host.dataset.compact || 'false';
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-expanded', 'false');
  host.replaceChildren(button);
  renderButton(button);
  button.addEventListener('click', () => open(button));
  onChange(() => {
    renderButton(button);
    if (modal) {
      modal.querySelector('h2').textContent = t('language.modal.title');
      modal.querySelector('[data-lang-close]').setAttribute('aria-label', t('common.close'));
    }
  });
}
