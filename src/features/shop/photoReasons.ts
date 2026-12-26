import { t } from '../../i18n'
import type { PhotoKind, PhotoReason } from '../../api/types'

/**
 * Why our team sent one photo back, and how to fix it, in the reader's language (api.md 5: "the app has the words").
 * A reason this app doesn't know yet (a newer backend's) still says to take it again.
 */
export function photoReasonText(kind: PhotoKind, reason: PhotoReason | string): { title: string | null; fix: string } {
  switch (reason) {
    case 'BOARD_NOT_VISIBLE':
      return { title: null, fix: t('sign.fixFront') }
    case 'OWNER_PHOTO_UNCLEAR':
      return { title: null, fix: t('sign.whyOwnerUnclear') }
    case 'TOO_DARK':
      return kind === 'OWNER' ? { title: null, fix: t('sign.faceDark') } : { title: t('sign.darkTitle'), fix: t('sign.darkFix') }
    case 'SHAKY':
      return { title: t('sign.blurTitle'), fix: t('sign.blurFix') }
    case 'SHOWS_A_FACE':
      return { title: null, fix: t('sign.fixInside') }
    case 'NOT_THIS_SALON':
      return { title: null, fix: t('sign.whyNotThisSalon') }
    case 'NOT_ALLOWED':
      return { title: null, fix: t('sign.whyNotAllowed') }
    default:
      return { title: null, fix: t('sign.msgBack') }
  }
}

/** The general codes older apps get for the same photos (api.md 5): an app that shows the photos leaves them out. */
export const PHOTO_GENERAL_CODES = ['SHOP_FRONT_PHOTO', 'BOARD_NOT_VISIBLE', 'INSIDE_PHOTOS', 'OWNER_PHOTO_UNCLEAR']
