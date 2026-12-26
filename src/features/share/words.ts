import { t } from '../../i18n'
import { CUSTOMER_APP_ON_PLAY } from '../../lib/business'

/**
 * The words that go out with the salon's link. While customers can't book from it (CUSTOMER_APP_ON_PLAY is false) they
 * say what can be seen there; the booking words come back with the app on Google Play.
 */
export function shareWords(canBook: boolean = CUSTOMER_APP_ON_PLAY) {
  return {
    /** "{salon} on Clozest. …: {link}" */
    message: (salon: string, link: string) => t(canBook ? 'share.message' : 'share.messageLook', { salon, link }),
    /** After a day's free times and their link: what to do about them; nothing once they can book there */
    freeAsk: () => (canBook ? '' : t('dash.freeAsk')),
    /** Today's "Few bookings today?" */
    slowDay: () => t(canBook ? 'day.slowDayBody' : 'day.slowDayBodyLook'),
    customersSee: () => t(canBook ? 'share.customersSee' : 'share.customersSeeLook'),
    /** On the poster: where to book; nothing while the app isn't there */
    posterBook: () => (canBook ? t('share.posterBook') : null),
  }
}
