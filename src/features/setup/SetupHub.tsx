import { Link } from 'react-router'
import { useClosures, useRegistration, useSalonHours, useServices, useSettings, useStaff } from '../../api/salon'
import { useSalonCards } from '../../api/cards'
import { useMyPhotos, useShop } from '../../api/shop'
import { usePublicNumber } from '../../api/publicNumber'
import { useSalonPage } from '../../api/salonPage'
import { FaceOf } from '../../components/Face'
import { LineIcon } from '../../components/LineIcon'
import { numberText } from '../number/words'
import { LinkRow, Page, type RowPicture } from '../../components/ui'
import { useT } from '../../i18n'
import { can } from '../../lib/roles'
import { CATEGORY_WORD } from '../shop/SalonKind'
import { FirstTimeHint } from '../guide/FirstTimeHint'
import { SkippedStepsRow } from '../guide/SkippedStepsRow'
import { useBarbersWeekRow } from '../roster/rows'
import { useLoyaltyRow } from '../loyalty/rows'
import { planHas, usePlanFeatures } from '../subscription/features'
import { useMessageLines } from '../../api/whatsapp'
import { SalonLockedCard } from '../pro/SalonLocked'
import { registrationLine } from '../../lib/registrationLine'

interface Row {
  to: string
  icon: RowPicture
  title: string
  sub: string
  /** It waits for an answer */
  warn: boolean
}

/** The salon's setup, in four parts: bringing customers in, who they are, the salon itself, its days and people. Owner edits; helpers look. */
export function SetupHub() {
  const t = useT()
  const shop = useShop()
  const services = useServices()
  const staff = useStaff()
  const settings = useSettings()
  const hours = useSalonHours()
  const rights = can(shop.myRole)
  const closures = useClosures(rights.closures)
  const edit = rights.editSetup
  const sub = (q: { isError: boolean }, text: string | null) => (text ?? (q.isError ? t('setup.couldntLoadOpen') : '…'))
  const owner = shop.myRole === 'OWNER'
  // Grow and Pro rows: only on a plan that has them (a lower plan doesn't show them; the locked card names them)
  const features = usePlanFeatures()
  const week = useBarbersWeekRow(features.sees('BARBERS_WEEK'))
  const loyalty = useLoyaltyRow(features.sees('LOYALTY'))
  // Start: a line set in the trial can still be taken off, so its row shows while one is there (the owner only)
  const keptLine = useMessageLines(owner && !features.pending && !features.sees('OWN_LINE') && !planHas(features.plan, 'OWN_LINE'))
  const hasKeptLine = Boolean(keptLine.data?.comeBack || keptLine.data?.birthday)
  // "My own card" (the owner; a backend without cards answers none) takes the place of "Your own line in messages".
  // A line he saved before stays reachable while a message can still carry it (some card isn't on)
  const cards = useSalonCards(owner && shop.type === 'SALON')
  const hasCards = Boolean(cards.data)
  const cardsAllOn = Boolean(cards.data?.cards.every((c) => c.state === 'ON'))
  const oldLines = useMessageLines(hasCards && features.sees('OWN_LINE'))
  // Nothing until the cards answer, so the row doesn't show and then vanish under the finger
  const lineRow = features.sees('OWN_LINE') && !cards.isLoading && (!hasCards || (!cardsAllOn && Boolean(oldLines.data?.comeBack || oldLines.data?.birthday)))
  const registration = useRegistration(owner && shop.type === 'SALON')
  // What the owner gave at registration: his to change any time (helpers don't see these)
  const page = useSalonPage(owner && shop.type === 'SALON')
  const number = usePublicNumber(owner && shop.type === 'SALON')
  const row = (to: string, icon: RowPicture, title: string, sub: string, warn = false): Row => ({ to, icon, title, sub, warn })
  const groups: { title: string; rows: (Row | false | null | undefined)[] }[] = [
    {
      title: t('setup.groupBring'),
      rows: [
        row('/salon/share', 'share', t('share.title'), t('share.setupRowSub')),
        hasCards && row('/salon/cards', 'mail', t('cards.title'), t('cards.rowSub')),
        row('/salon/offers', '%', t('setup.offersTitle'), t('setup.rowOffersSub')),
        // Pro: next to the offers, the other discount (H04)
        loyalty && row('/salon/loyalty', 'heart', t('loyalty.rowTitle'), loyalty.sub),
        // Grow: the owner's own line in the reminders and wishes his customers get in the app, beside the offers
        lineRow && row('/salon/own-line', 'chat', t('lines.title'), t('lines.rowSub')),
        hasKeptLine && row('/salon/own-line', 'chat', t('lines.title'), t('lines.needPlanRow')),
      ],
    },
    {
      // Who came, and what they said of it; owner and helpers
      title: t('setup.groupCustomers'),
      rows: [row('/salon/customers', 'people', t('customers.title'), t('customers.rowSub')), row('/salon/ratings', 'star', t('setup.rowRatings'), t('setup.rowRatingsSub'))],
    },
    {
      // What the owner gave at registration is his to change any time (helpers see only the services here)
      title: t('setup.groupSalon'),
      rows: [
        owner && row('/setup/details', 'home', t('setup.rowDetails'), `${shop.name} · ${shop.area}`),
        // Which number customers can call (a backend that asks it)
        owner &&
          number.data &&
          row(
            '/setup/number',
            'phone',
            t('number.title'),
            number.data.number ? numberText(number.data.number) : number.data.waiting?.landline ? t('number.weCall', { phone: numberText(number.data.waiting.number) }) : t('sign.notPicked'),
            number.data.needsAnswer && !number.data.waiting?.landline && !(number.data.takenBack && number.data.bookings === 'ON'),
          ),
        owner && row('/setup/photos', 'camera', t('setup.rowPhotos'), t('setup.rowPhotosSub')),
        // What kind of salon, how many work there, its brand (customers search by kind)
        owner && row('/setup/kind', 'counter', t('sign.kindRow'), shop.category ? [t(CATEGORY_WORD[shop.category]), shop.brandName].filter(Boolean).join(' · ') : t('sign.notPicked')),
        row('/setup/services', 'salon', t('setup.servicesTitle'), sub(services, services.data ? t('setup.servicesOnOffer', { count: services.data.filter((s) => s.active).length }) : null)),
        // No trade licence is asked for any more: the row stays only while one from before is stored, to remove it
        owner && Boolean(shop.registrationDocFileId) && row('/setup/document', 'file', t('setup.rowLicence'), t('shop.licenceRemove')),
        // The business registration (a live salon, and a backend that has it)
        owner && registration.data && row('/setup/registration', 'file', t('setup.regRow'), t('setup.regSee', { line: registrationLine(registration.data.shown) })),
      ],
    },
    {
      title: t('setup.groupDays'),
      rows: [
        row('/setup/hours', 'clock', t('setup.hoursTitle'), sub(hours, hours.data ? (hours.data.days.length ? t('setup.openDaysAWeek', { count: hours.data.days.length }) : t('setup.notSetYet')) : null)),
        // Next to the opening hours, where an owner looks for a holiday
        rights.closures && row('/salon/closures', 'bookings', t('setup.closedDays'), sub(closures, closures.data ? (closures.data.length ? t('setup.holidaysSet', { count: closures.data.length }) : t('setup.holidaysNone')) : null)),
        row('/setup/staff', 'you', t('setup.barbersTitle'), sub(staff, staff.data ? t('setup.barbersWorking', { count: staff.data.filter((s) => s.active).length }) : null)),
        // Grow: who works which day, under the barbers (R01); its sub says when leave requests wait (H01)
        week && row('/salon/week', 'checks', t('roster.rowTitle'), week.sub, week.warn),
        // Helpers next to the barbers, where an owner looks to "add my staff"
        rights.team && row('/team', 'plus', t('setup.rowTeam'), t('setup.rowTeamSub')),
        row('/setup/rules', 'sliders', t('setup.rulesTitle'), sub(settings, settings.data ? t('setup.rulesSummary', { notice: String(settings.data.minLeadMinutes), days: settings.data.maxDaysAhead }) : null)),
      ],
    },
  ]
  return (
    <Page title={t('setup.hubTitle')}>
      <FirstTimeHint screen="salon" text={edit ? t('guide.hintSalon') : t('guide.hintSalonHelper')} />
      {/* The setup steps skipped on Today, to bring back once that card is gone */}
      <SkippedStepsRow />
      {!edit && <p className="text-sm text-muted">{t('setup.ownerOnlyChange')}</p>}
      {page.data && <PageRow />}
      {groups.map((g, i) => (
        <section key={g.title} aria-labelledby={`salon-group-${i}`} className="flex flex-col gap-2">
          <h2 id={`salon-group-${i}`} className="mt-2 font-display font-semibold break-words">
            {g.title}
          </h2>
          <ul className="flex flex-col gap-2">
            {g.rows.map(
              (r) =>
                r && (
                  <li key={r.to}>
                    {/* Each screen's back arrow comes back here (they are opened from Today's setup card and More too) */}
                    <LinkRow to={r.to} state={{ from: '/setup' }} icon={r.icon}>
                      <span className="flex flex-col">
                        <span className="font-semibold">{r.title}</span>
                        <span className={r.warn ? 'text-sm font-medium text-warn' : 'text-sm text-muted'}>{r.sub}</span>
                      </span>
                    </LinkRow>
                  </li>
                ),
            )}
          </ul>
        </section>
      ))}
      <SalonLockedCard />
    </Page>
  )
}

/** First of all: the salon's page, as the photo customers meet it with. */
function PageRow() {
  const t = useT()
  const shop = useShop()
  const front = useMyPhotos().data?.photos.find((p) => p.kind === 'FRONT')?.url ?? null
  return (
    <Link to="/setup/page" state={{ from: '/setup' }} className="ticket flex w-full items-center gap-3.5 rounded-2xl border border-edge p-3 text-white">
      <FaceOf name={shop.name} url={front} className="h-16 w-20 rounded-xl text-2xl" />
      <span className="min-w-0 flex-1">
        <span className="block font-display text-lg leading-snug font-bold">{t('page.title')}</span>
        <span className="mt-0.5 block text-sm leading-snug">{t('page.rowSub')}</span>
      </span>
      <LineIcon name="chevron" />
    </Link>
  )
}
