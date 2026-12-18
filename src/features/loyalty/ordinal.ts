/** The app's languages (i18n's Lang), written out so the e2e tests can use ordinal() without the i18n module. */
type Lang = 'en' | 'hi' | 'te' | 'mr' | 'ta' | 'kn'

/**
 * "6th": the ordinal for {nth} in loyalty.rule, loyalty.onCard and loyalty.saved, in the form each language's text
 * needs (Lakshmi's, as the customer app's salon.rewardTerms): hi feminine, for विज़िट (हर 6वीं विज़िट; 1–4 in words:
 * पहली, दूसरी, तीसरी, चौथी); mr before भेटीला (दर 6व्या भेटीला; 1–4 in words); te 6వ, ta 6-வது, kn 6ನೇ for every
 * number. English by its rules: 1st, 2nd, 3rd, 4th, 11th, 21st.
 */
const WORDS: Partial<Record<Lang, string[]>> = {
  hi: ['पहली', 'दूसरी', 'तीसरी', 'चौथी'],
  mr: ['पहिल्या', 'दुसऱ्या', 'तिसऱ्या', 'चौथ्या'],
}
const AFTER: Partial<Record<Lang, string>> = { hi: 'वीं', mr: 'व्या', te: 'వ', ta: '-வது', kn: 'ನೇ' }

export function ordinal(n: number, lang: Lang): string {
  if (lang !== 'en') return WORDS[lang]?.[n - 1] ?? `${n}${AFTER[lang] ?? ''}`
  const suffix = { one: 'st', two: 'nd', few: 'rd', other: 'th' } as Record<string, string>
  return `${n}${suffix[new Intl.PluralRules('en', { type: 'ordinal' }).select(n)] ?? 'th'}`
}
