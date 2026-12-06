// Loaded by every page as a module. The app's own scripts are classic
// scripts, so the runtime is also published on window.i18n, and a change of
// language is announced as an "i18n:change" event they redraw on.
import { init, t, setLocale, getLocale, getLocales, onChange, applyTo, formatNumber } from './i18n.js';
import { locales, registry } from './locales.js';
import { mountSwitcher } from './switcher.js';

init({ locales, registry, storageKey: 'stageconnect.locale' });
window.i18n = { t, setLocale, getLocale, getLocales, onChange, applyTo, formatNumber };
onChange((code) => window.dispatchEvent(new CustomEvent('i18n:change', { detail: { locale: code } })));
document.querySelectorAll('[data-language-switcher]').forEach((el) => mountSwitcher(el));
window.dispatchEvent(new CustomEvent('i18n:ready', { detail: { locale: getLocale() } }));
