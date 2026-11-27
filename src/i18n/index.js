import { launcher } from './pt-BR/launcher';

export const locales = {
  'pt-BR': { launcher }
};

export function translate(locale, key, vars = {}) {
  const dict = locales[locale] || locales['pt-BR'];
  const val = String(key)
    .split('.')
    .reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), dict);
  if (typeof val !== 'string') return key;
  return val.replace(/\{\{(\w+)\}\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : ''));
}

export function useI18n(locale = 'pt-BR') {
  return {
    locale,
    messages: locales[locale] || locales['pt-BR'],
    t: (key, vars) => translate(locale, key, vars)
  };
}
