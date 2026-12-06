// Every locale, imported statically so switching needs no network request
// and works offline (docs/i18n-retrofit-spec.md §10).
import en from './en.json' with { type: 'json' };
import zhSg from './zh-sg.json' with { type: 'json' };
import ms from './ms.json' with { type: 'json' };
import ta from './ta.json' with { type: 'json' };

export const locales = { en, 'zh-SG': zhSg, ms, ta };

export const registry = [
  { code: 'en', name: 'English', dir: 'ltr' },
  { code: 'zh-SG', name: '中文（新加坡）', dir: 'ltr' },
  { code: 'ms', name: 'Bahasa Melayu', dir: 'ltr' },
  { code: 'ta', name: 'தமிழ்', dir: 'ltr' },
];
