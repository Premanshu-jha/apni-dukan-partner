import { Link } from 'react-router'
import { useClosures, useRegistration, useSalonHours, useServices, useSettings, useStaff } from '../../api/salon'
import { useSalonCards } from '../../api/cards'
import { useMyPhotos, useShop } from '../../api/shop'
import { usePublicNumber } from '../../api/publicNumber'
import { useSalonPage } from '../../api/salonPage'
import { FaceOf } from '../../components/Face'
import { LineIcon } from '../../components/LineIcon'
import { numberText } from '../number/words'
import { LinkRow, Page } from '../../components/ui'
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

/** The salon's setup: what it offers, who works, and the booking rules. Owner edits; helpers look. */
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
  const salonRows = owner
    ? [
        // Which number customers can call (a backend that asks it)
        ...(number.data
          ? [
              {
                to: '/setup/number',
                title: t('number.title'),
                sub: number.data.number ? numberText(number.data.number) : number.data.waiting?.landline ? t('number.weCall', { phone: numberText(number.data.waiting.number) }) : t('sign.notPicked'),
                warn: number.data.needsAnswer && !number.data.waiting?.landline && !(number.data.takenBack && number.data.bookings === 'ON'),
              },
            ]
          : []),
        { to: '/setup/details', title: t('setup.rowDetails'), sub: `${shop.name} · ${shop.area}` },
        { to: '/setup/photos', title: t('setup.rowPhotos'), sub: t('setup.rowPhotosSub') },
        // What kind of salon, how many work there, its brand (customers search by kind)
        {
          to: '/setup/kind',
          title: t('sign.kindRow'),
          sub: shop.category ? [t(CATEGORY_WORD[shop.category]), shop.brandName].filter(Boolean).join(' · ') : t('sign.notPicked'),
        },
        // No trade licence is asked for any more: the row stays only while one from before is stored, to remove it
        ...(shop.registrationDocFileId
          ? [{ to: '/setup/document', title: t('setup.rowLicence'), sub: t('shop.licenceRemove') }]
          : []),
        // The business registration (a live salon, and a backend that has it)
        ...(registration.data
          ? [{ to: '/setup/registration', title: t('setup.regRow'), sub: t('setup.regSee', { line: registrationLine(registration.data.shown) }) }]
          : []),
      ]
    : []
  const rows = [
    // First: how to bring customers in (also in More)
    { to: '/salon/share', title: t('share.title'), sub: t('share.setupRowSub') },
    ...(hasCards ? [{ to: '/salon/cards', title: t('cards.title'), sub: t('cards.rowSub') }] : []),
    // Then: who came (Share brings them in, this shows who did); owner and helpers
    { to: '/salon/customers', title: t('customers.title'), sub: t('customers.rowSub') },
    ...salonRows,
    {
      to: '/setup/services',
      title: t('setup.servicesTitle'),
      sub: sub(services, services.data ? t('setup.servicesOnOffer', { count: services.data.filter((s) => s.active).length }) : null),
    },
    {
      to: '/setup/hours',
      title: t('setup.hoursTitle'),
      sub: sub(hours, hours.data ? (hours.data.days.length ? t('setup.openDaysAWeek', { count: hours.data.days.length }) : t('setup.notSetYet')) : null),
    },
    // Next to the opening hours, where an owner looks for a holiday (also in More)
    ...(rights.closures
      ? [
          {
            to: '/salon/closures',
            title: t('setup.closedDays'),
            sub: sub(closures, closures.data ? (closures.data.length ? t('setup.holidaysSet', { count: closures.data.length }) : t('setup.holidaysNone')) : null),
          },
        ]
      : []),
    { to: '/setup/staff', title: t('setup.barbersTitle'), sub: sub(staff, staff.data ? t('setup.barbersWorking', { count: staff.data.filter((s) => s.active).length }) : null) },
    // Grow: who works which day, under the barbers (R01); its sub says when leave requests wait (H01)
    ...(week ? [{ to: '/salon/week', title: t('roster.rowTitle'), sub: week.sub, warn: week.warn }] : []),
    // Helpers next to the barbers, where an owner looks to "add my staff" (also in More)
    ...(rights.team ? [{ to: '/team', title: t('setup.rowTeam'), sub: t('setup.rowTeamSub') }] : []),
    // Next to the services and prices they are about (also in More)
    { to: '/salon/offers', title: t('setup.offersTitle'), sub: t('setup.rowOffersSub') },
    // Pro: next to the offers, the other discount (H04)
    ...(loyalty ? [{ to: '/salon/loyalty', title: t('loyalty.rowTitle'), sub: loyalty.sub, warn: false }] : []),
    // Grow: the owner's own line in the reminders and wishes his customers get in the app, beside the offers
    ...(lineRow ? [{ to: '/salon/own-line', title: t('lines.title'), sub: t('lines.rowSub'), warn: false }] : []),
    ...(hasKeptLine ? [{ to: '/salon/own-line', title: t('lines.title'), sub: t('lines.needPlanRow'), warn: false }] : []),
    { to: '/salon/ratings', title: t('setup.rowRatings'), sub: t('setup.rowRatingsSub') },
    {
      to: '/setup/rules',
      title: t('setup.rulesTitle'),
      sub: sub(settings, settings.data ? t('setup.rulesSummary', { notice: String(settings.data.minLeadMinutes), days: settings.data.maxDaysAhead }) : null),
    },
  ]
  return (
    <Page title={t('setup.hubTitle')}>
      <FirstTimeHint screen="salon" text={edit ? t('guide.hintSalon') : t('guide.hintSalonHelper')} />
      {/* The setup steps skipped on Today, to bring back once that card is gone */}
      <SkippedStepsRow />
      {!edit && <p className="text-sm text-muted">{t('setup.ownerOnlyChange')}</p>}
      {page.data && <PageRow />}
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.to}>
            {/* Each screen's back arrow comes back here (they are opened from Today's setup card and More too) */}
            <LinkRow to={r.to} state={{ from: '/setup' }}>
              <span className="flex flex-col">
                <span className="font-semibold">{r.title}</span>
                <span className={'warn' in r && r.warn ? 'text-sm font-medium text-warn' : 'text-sm text-muted'}>{r.sub}</span>
              </span>
            </LinkRow>
          </li>
        ))}
      </ul>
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
