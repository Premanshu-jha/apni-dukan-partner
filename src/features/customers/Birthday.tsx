import { t } from '../../i18n'
import type { Birthday } from '../../api/whatsapp'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "15 Dec": day and month only, never the year, in the app's month words. */
export function birthdayText(b: Birthday): string {
  return t('shop.dayMonth', { day: b.day, month: t(`shop.monthShort${MONTHS[b.month - 1]}`) })
}
