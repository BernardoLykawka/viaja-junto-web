import countries from 'i18n-iso-countries';

/**
 * Bandeiras dos países (pacote flag-icons, MIT), servidas pelo próprio app: cada SVG vira um arquivo
 * do build e só é baixado quando aparece. Nada sai para serviço externo.
 */
const FLAGS = import.meta.glob<string>('/node_modules/flag-icons/flags/4x3/*.svg', { query: '?no-inline', import: 'default', eager: true });

/** URL da bandeira pelo código ISO alfa-3 (ex.: "FRA"); null quando não há bandeira para o código. */
export function flagUrl(a3: string | null | undefined): string | null {
  const a2 = a3 ? countries.alpha3ToAlpha2(a3)?.toLowerCase() : null;
  return a2 ? (FLAGS[`/node_modules/flag-icons/flags/4x3/${a2}.svg`] ?? null) : null;
}
