import { useLocation, useNavigate } from 'react-router'
import { INBOX_MAX_PAGES, useInbox, useMarkRead, type InboxItem } from '../../api/notifications'
import { messageOf } from '../../api/errors'
import { Button, EmptyState, ErrorState, Loading, Page } from '../../components/ui'
import { hasText, keepTimes, language, t, useT } from '../../i18n'
import { dateTimeIst, minutesUntil } from '../../lib/ist'
import { messageScreen } from '../../lib/messageLinks'
import { cameFrom } from '../shop/Register'
import { NeedOlder } from '../help/NeedOlder'
import { LineIcon, type LineIconName } from '../../components/LineIcon'

/** "Just now", "12 min ago", "3 h ago", else the date and time. */
function when(sentAt: string): string {
  const ago = -minutesUntil(sentAt)
  if (ago < 1) return t('notifications.justNow')
  if (ago < 60) return t('notifications.minAgo', { minutes: ago })
  if (ago < 24 * 60) return t('notifications.hoursAgo', { hours: Math.floor(ago / 60) })
  return dateTimeIst(sentAt)
}

/**
 * The message's title. A message written before the backend wrote in the reader's language comes in English only: in
 * another language, the title its type has here instead (the body stays as sent: it carries names and times).
 */
export function titleOf(m: Pick<InboxItem, 'type' | 'title'>): string {
  if (language() === 'en' || !englishOnly(m.title)) return m.title
  const key = `notifications.type${m.type}`
  return hasText(key) ? t(key) : m.title
}

/** Only Latin letters, digits and punctuation: written in English. */
function englishOnly(text: string): boolean {
  return /[A-Za-z]/.test(text) && /^[\x20-\x7E’‘“”–—…₹]*$/.test(text)
}

const icons: Record<string, LineIconName> = {
  SALON_NEW_BOOKING: 'plus',
  SALON_BOOKING_MOVED: 'clock',
  SALON_BOOKING_CANCELLED: 'x',
  SALON_CANT_FIND: 'pin',
  SALON_BOOKING_REASSIGNED: 'swap',
  SALON_CANCELLED_BY_SALON: 'x',
  SALON_WALK_IN_CANCELLED: 'x',
  // Grow: leave requests (the owner is asked; the barber is answered) and Pro's Monday summary
  SALON_LEAVE_REQUESTED: 'help',
  SALON_LEAVE_APPROVED: 'check',
  SALON_LEAVE_DECLINED: 'x',
  SALON_LEAVE_CLOSED: 'warn',
  SALON_LEAVE_LAPSED: 'warn',
  SALON_WEEK_SUMMARY: 'chart',
  SALON_PRICE_ASKED: 'help',
  SALON_PRICE_SETTLED: 'check',
  SALON_PRICE_GROUP_MOVED: 'chart',
  SALON_NUMBER_OFF: 'phone',
  SALON_NUMBER_CHANGED: 'phone',
  SALON_WORK_PHOTO_GONE_BAD: 'warn',
  SALON_LANDMARK_OFF: 'pin',
  SALON_SHOWN_AS_WOMAN: 'you',
  SHOP_BRAND_CHANGED: 'salon',
  SHOP_APPROVED: 'check',
  SHOP_RECHECKED: 'check',
  SHOP_FIX_ASKED: 'warn',
  SHOP_ADDRESS_CHANGED: 'check',
  SHOP_ADDRESS_DECLINED: 'warn',
  SHOP_NOT_APPROVED: 'warn',
  SHOP_SUSPENDED: 'warn',
  SHOP_DOCUMENT_REMOVED: 'warn',
  SHOP_LICENCE_PASSED: 'check',
  SHOP_LICENCE_FAILED: 'warn',
  SHOP_LICENCE_EXPIRING: 'warn',
  SHOP_LICENCE_EXPIRED: 'warn',
  SHOP_REINSTATED: 'check',
  SHOP_HANDOVER_REQUEST: 'swap',
  SHOP_HANDOVER_ACCEPTED: 'swap',
  SHOP_HANDOVER_DECLINED: 'x',
  SHOP_HANDOVER_DONE: 'check',
  SHOP_INVITE: 'plus',
  PARTNERHELP_REPLIED: 'mail',
  SHOP_INVITE_ACCEPTED: 'check',
  SHOP_INVITE_DECLINED: 'x',
  SUBSCRIPTION_AUTOPAY: 'check',
  SUBSCRIPTION_PAID: 'check',
  SUBSCRIPTION_FREE_DAYS: 'check',
  SUBSCRIPTION_FAILED: 'warn',
  SUBSCRIPTION_STOPPED: 'warn',
  SUBSCRIPTION_STOPPED_CLOZEST: 'warn',
  SUBSCRIPTION_ENDING: 'warn',
  SUBSCRIPTION_ENDED: 'warn',
  SUBSCRIPTION_HIDDEN: 'warn',
  SUBSCRIPTION_NEW_PLANS: 'plus',
  SUBSCRIPTION_FIRST_CHARGE: 'clock',
  PLAN_CHANGE_REMIND: 'warn',
  PLAN_CHANGE_DROPPED: 'warn',
  // About the person, not the salon: no screen of their own, Today says what it was about
  ACCOUNT_MOVED: 'phone',
  EMAIL_ADDED: 'mail',
}

const alarming = new Set([
  'SALON_BOOKING_CANCELLED',
  'SALON_CANCELLED_BY_SALON',
  'SALON_WALK_IN_CANCELLED',
  'SHOP_NOT_APPROVED',
  'SHOP_FIX_ASKED',
  'SHOP_ADDRESS_DECLINED',
  'SHOP_SUSPENDED',
  'SHOP_DOCUMENT_REMOVED',
  'SHOP_HANDOVER_DECLINED',
  'SHOP_INVITE_DECLINED',
])

/**
 * Only this app's own pages are opened from a message, by the same rule as a tapped push (lib/messageLinks.ts): the
 * day board, paying the subscription, the screens a fix or licence message points to, shop news on More, hand-over
 * requests ("A shop for you": /handover), invitations to join a shop (/invites), a support request and, with the
 * kirana switch on, a kirana's licences (and the nearest screen for its other messages).
 */
export function safePath(url: string | null, type?: string | null): string | null {
  return messageScreen(url, type)
}

export function Inbox() {
  const t = useT()
  const navigate = useNavigate()
  const inbox = useInbox()
  const markRead = useMarkRead()
  const items = inbox.data?.pages.flatMap((p) => p.items) ?? []
  const unread = inbox.data?.pages[0]?.unread ?? 0
  // Opened from More: back to More (not to another tab)
  const location = useLocation()

  function open(item: InboxItem) {
    if (!item.read) markRead.mutate([item.id])
    const path = safePath(item.url, item.type)
    // A message with no screen of its own here (or one this version doesn't know): Today, saying what it was about,
    // so a tap is never a dead end
    // Screens that go back where they were opened from (cameFrom) come back here
    if (path) navigate(path, { state: { from: '/notifications' } })
    else navigate('/', { state: { aboutMessage: titleOf(item) } })
  }

  return (
    <Page back={cameFrom(location, '/salon/day')} title={t('notifications.title')}>
      {unread > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted">{t('notifications.unreadCount', { count: unread > 99 ? '99+' : unread })}</p>
          <button
            type="button"
            className="text-sm font-semibold text-link disabled:opacity-50"
            disabled={markRead.isPending}
            // Every message up to the newest one on screen, older pages not loaded included (so the bell's count
            // clears, whatever the number); a message that arrived after the list loaded stays unread
            onClick={() => {
              const newest = items[0]?.sentAt
              if (newest) markRead.mutate({ upTo: newest })
              else void inbox.refetch()
            }}
          >
            {t('notifications.markAllRead')}
          </button>
        </div>
      )}
      {inbox.isPending ? (
        <Loading />
      ) : inbox.isError && !inbox.data ? (
        // Only when nothing is on screen yet: a failed "Show older" or refresh keeps the messages and says so below
        <ErrorState message={messageOf(inbox.error)} onRetry={() => inbox.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title={t('notifications.noneTitle')} body={t('notifications.noneBody')} />
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => open(m)}
                className={`flex w-full gap-3 rounded-2xl border p-4 text-left transition hover:bg-raised ${m.read ? 'border-line bg-surface' : 'border-accent/45 border-l-4 border-l-accent bg-surface'}`}
              >
                <span
                  aria-hidden
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base font-bold ${alarming.has(m.type) ? 'bg-bad/15 text-bad' : 'bg-brand/15 text-link'}`}
                >
                  <LineIcon name={icons[m.type] ?? 'bell'} size={20} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className={m.read ? 'font-medium' : 'font-semibold'}>{keepTimes(titleOf(m))}</span>
                    {!m.read && (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent">
                        <span className="sr-only">{t('notifications.unread')}</span>
                      </span>
                    )}
                  </span>
                  <span className="text-sm text-muted">{keepTimes(m.body)}</span>
                  <span className="text-xs text-muted">{when(m.sentAt)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {inbox.data && (inbox.isError || markRead.isError) && (
        <p role="alert" className="text-sm text-bad">
          {markRead.isError
            ? t('notifications.markFailed')
            : inbox.isFetchNextPageError ? t('notifications.olderFailed') : t('notifications.refreshFailed')}
        </p>
      )}
      {inbox.hasNextPage && (
        <Button variant="secondary" busy={inbox.isFetchingNextPage} onClick={() => inbox.fetchNextPage()}>
          {t('notifications.showOlder')}
        </Button>
      )}
      {inbox.data && inbox.data.pages.length >= INBOX_MAX_PAGES && inbox.data.pages[inbox.data.pages.length - 1].next && (
        <NeedOlder note={t('notifications.showingLatest', { count: items.length })} about={t('notifications.title')} />
      )}
      <p className="text-center text-xs text-muted">{t('notifications.keptFor')}</p>
    </Page>
  )
}
