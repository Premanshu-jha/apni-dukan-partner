/** The one registration line a salon's page shows: never "registered" or "not registered". */
import { t } from '../i18n'

const KEYS: Record<string, string> = {
  GST: 'setup.regGst',
  UDYAM: 'setup.regUdyam',
  COMPANY: 'setup.regCompany',
  TRADE_LICENCE: 'setup.regTrade',
  SHOP_REGISTRATION: 'setup.regShop',
  NONE_GIVEN: 'setup.regNone',
}

/** NOT_TOLD, a paper this app doesn't know, or an older backend without the field: "hasn't told us yet". */
export function registrationLine(r: { paper: string; number?: string | null } | undefined): string {
  return t(KEYS[r?.paper ?? ''] ?? 'setup.regNotTold', { number: r?.number ?? '' })
}
