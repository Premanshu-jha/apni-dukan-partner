import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { missingSteps, useSession } from '../../store/session'
import { useMyShop } from '../../api/shop'
import { useChatState } from '../../api/chat'
import { Button, Card, Loading, Page } from '../../components/ui'
import { ContactUs } from '../../components/ContactUs'
import { LineIcon } from '../../components/LineIcon'
import { ProHelpCard } from '../pro/ProHelp'
import { kiranaOn, SUPPORT_EMAIL } from '../../lib/config'
import { loadRegisterKind } from '../../lib/registerDraft'
import { nextAfterSignIn, rememberReturn } from '../auth/flow'
import { useT } from '../../i18n'
import { HowToAnswers } from './HowTo'
import { SupportFace } from '../chat/ChatScreen'
import { chatLink, safeFrom } from './links'

/** The most of a subject or a screen's words carried into the chat's box from a link. */
const SUBJECT_MAX = 100

/**
 * /help: "Help". The chat with Clozest support is the one big choice (its new reply, when there is one), then Pro's
 * Call me back, Call us and WhatsApp us, and the how-to answers for this person's role, searchable, each with "Take me
 * there". A link that says what to write (`about`, `text` or `write=1`: an error's "Write to us", a screen's "Ask us")
 * opens the chat with those words. See links.ts for everything /help takes.
 *
 * Anyone can open it, signed in or not: Call us and WhatsApp us are for everyone. The chat is for someone signed in and
 * set up (the reply comes in the chat and as a notification); otherwise one tap to sign in or finish (and back here).
 */
export function NeedHelp() {
  const [params] = useSearchParams()
  const status = useSession((s) => s.status)
  if (status === 'starting') return <Loading />
  const writing = params.has('about') || params.has('text') || params.get('write') === '1'
  return writing ? <WriteToUs /> : <HelpHome />
}

/**
 * Signed in and set up: the chat itself needs no email or name, but in this app every screen behind sign-in does (the
 * sign-up's steps come first, SignedIn in app/guards.tsx), so the chat follows that rule.
 */
function useCanChat(): boolean {
  return useSession((s) => s.status === 'signedIn' && s.user !== null && missingSteps(s.user).length === 0)
}

/** The chat, with what a link knew: the words to start with, and the screen it was opened from. */
function chatFrom(params: URLSearchParams): string {
  const text = params.get('text')?.slice(0, 5000) || params.get('about')?.slice(0, SUBJECT_MAX) || null
  return chatLink({ text, from: safeFrom(params.get('from')) })
}

/** Call us / WhatsApp us at the top, with the screen they came about and the shop code (when known) typed in. */
function TalkToUs({ about, shopCode }: { about: string | null; shopCode?: number | null }) {
  const t = useT()
  return (
    <div className="flex flex-col gap-2">
      <ContactUs screen={about ?? t('help.title')} shopCode={shopCode} heading={t('help.talkToUs')} />
      {shopCode != null && <p className="text-center text-sm">{t('help.tellShopCode', { code: String(shopCode) })}</p>}
    </div>
  )
}

/**
 * The chat signed out, or before sign-up is finished (the privacy policy, the email, the name): why, and one tap to
 * sign in or finish it. Back here afterwards, with the chat opening.
 */
function NeedsEmail() {
  const t = useT()
  const navigate = useNavigate()
  const location = useLocation()
  const user = useSession((s) => (s.status === 'signedIn' ? s.user : null))
  const missing = user ? missingSteps(user) : []
  // The privacy policy to agree to first (a new version); else only the name missing (the email is verified): say that
  const agree = missing[0] === 'agree'
  const nameOnly = user !== null && !agree && !missing.includes('email')
  const what = !user ? 'SignIn' : agree ? 'Agree' : nameOnly ? 'Name' : 'Email'
  const back = () => {
    const p = new URLSearchParams(location.search)
    p.set('write', '1')
    return `${location.pathname}?${p.toString()}`
  }
  return (
    <Card className="flex flex-col gap-3">
      <p className="font-semibold">{t(`help.need${what}Title`)}</p>
      <p className="text-sm text-muted">{t(`help.need${what}Body`)}</p>
      <Button
        className="min-h-14 text-lg"
        onClick={() => {
          rememberReturn(back())
          navigate(user ? nextAfterSignIn(user) : '/signin')
        }}
      >
        {t(!user ? 'help.signInToWrite' : agree ? 'help.readAndAgree' : nameOnly ? 'help.addMyName' : 'help.addMyEmail')}
      </Button>
    </Card>
  )
}

/** The help page: the chat first, then the other ways to reach us, then the answers. */
function HelpHome() {
  const t = useT()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const user = useSession((s) => s.user)
  const canChat = useCanChat()
  // The shop is read only for someone signed in and set up (Pro's card, the shop code, the answers for their shop)
  const ready = canChat
  const shop = useMyShop(ready)
  const from = safeFrom(params.get('from'))
  const topic = params.get('topic')?.slice(0, SUBJECT_MAX) || null
  // No shop yet, but "What do you run?" was answered with a kirana: the early answers are a salon's
  const kiranaRegistering = (!ready || shop.data === null) && kiranaOn() && loadRegisterKind(user?.id) === 'KIRANA'
  const toChat = chatLink({ from })
  return (
    <Page title={t('help.title')} back={from ? true : '/'} language={!ready}>
      {canChat && user ? <ChatCard userId={user.id} to={toChat} /> : <NeedsEmail />}
      {/* Pro: "We reply to Pro salons first" and Call me back, the owner only (P01–P04) */}
      {ready && <ProHelpCard shop={shop.data} myPhone={user?.phone} />}
      <TalkToUs about={topic ?? from} shopCode={shop.data?.shopCode} />
      {/* Without a verified email (or signed out) too: no shop is read then, so the answers about registering and
          joining (they need no email). A question not answered there goes into the chat, as its first words */}
      {(ready ? shop.isSuccess : true) && !kiranaRegistering && (
        <HowToAnswers shop={ready ? (shop.data ?? null) : null} from={from} onAsk={(q) => navigate(chatLink({ text: q.slice(0, SUBJECT_MAX), from }))} />
      )}
      <p className="text-center text-sm text-muted">
        {t('help.orEmailUsAt')}{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex min-h-11 items-center text-link underline [overflow-wrap:anywhere]">
          {SUPPORT_EMAIL}
        </a>
      </p>
    </Page>
  )
}

/**
 * "Chat with us": the one big choice on Help (design 1.22). With an answer of ours not read yet, that answer itself, so
 * it is read here without a tap; Open chat, else Start chat the first time.
 */
function ChatCard({ userId, to }: { userId: string; to: string }) {
  const t = useT()
  const state = useChatState(userId).data
  const reply = state && state.unread > 0 ? state.lastReply : null
  const started = Boolean(state?.request || state?.lastReply)
  return (
    <section className={`overflow-hidden rounded-3xl border bg-surface ${reply ? 'border-l-4 border-accent/45 border-l-accent' : 'border-brand/45'}`}>
      <div className="flex flex-col gap-4 bg-[radial-gradient(120%_110%_at_100%_0,rgb(61_155_255/0.26),transparent_62%)] p-5">
        {reply ? (
          <>
            <div className="flex items-center gap-3">
              <SupportFace />
              <span className="min-w-0 flex-1 font-semibold break-words">
                {t('chat.title')}
                {reply.supportName && ` · ${reply.supportName}`}
              </span>
              <span className="shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold text-accent ring-1 ring-accent/55">{t('chat.newReply')}</span>
            </div>
            <p className="line-clamp-3 text-base leading-relaxed [overflow-wrap:anywhere]">{reply.preview || t('chat.fileOnly')}</p>
          </>
        ) : (
          <>
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-ink">
                <LineIcon name="chat" size={30} />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-xl leading-snug font-semibold">{t('chat.cardTitle')}</h2>
                <p className="mt-1 text-sm text-muted">{t('chat.cardBody')}</p>
              </div>
            </div>
            <p className="-mt-1 text-sm text-muted">
              {t('chat.person')} · {t('chat.hours')}
            </p>
          </>
        )}
        <Link to={to} className="inline-flex min-h-12 items-center justify-center rounded-xl bg-action px-5 font-semibold text-action-ink active:bg-action-deep">
          {t(started ? 'chat.open' : 'chat.start')}
        </Link>
      </div>
    </section>
  )
}

/**
 * "Write to us", opened from Help or straight from a link: the chat, with the words the link brought in its box (never
 * over what they typed there); signed out, one tap to sign in, with Call us / WhatsApp us above.
 */
function WriteToUs() {
  const t = useT()
  const canChat = useCanChat()
  const [params] = useSearchParams()
  if (canChat) return <Navigate to={chatFrom(params)} replace />
  const about = params.get('about')?.slice(0, SUBJECT_MAX) || params.get('topic')?.slice(0, SUBJECT_MAX) || null
  return (
    <Page title={t('help.title')} back language>
      <TalkToUs about={about ?? safeFrom(params.get('from'))} />
      <NeedsEmail />
      <p className="text-center text-sm text-muted">
        {t('help.orEmailUsAt')}{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex min-h-11 items-center text-link underline [overflow-wrap:anywhere]">
          {SUPPORT_EMAIL}
        </a>
      </p>
    </Page>
  )
}

