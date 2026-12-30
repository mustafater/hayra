import { getAlpha2Codes } from 'i18n-iso-countries'

const codes = getAlpha2Codes()
export const isCountry = (code: unknown): code is string =>
  typeof code === 'string' && Object.hasOwn(codes, code)

export function countryChoices(lang: string) {
  const names = new Intl.DisplayNames(lang, {type: 'region'})
  return Object.keys(codes).map(code => [code, names.of(code) || code])
    .sort((a,b) => a[1].localeCompare(b[1], lang))
}
