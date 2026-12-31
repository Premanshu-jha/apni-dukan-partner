import { useQueryClient } from '@tanstack/react-query'
import { Fragment, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { explain, isApiError, messageOf } from '../../api/errors'
import { salonKeys, setupApi, useSalonHours, useServices, useStaff, refreshSalonWork, SETUP_KEYS } from '../../api/salon'
import { refreshLeave } from '../../api/roster'
import { pageKey } from '../../api/salonPage'
import { salonShifts } from '../../lib/salonHours'
import { fileApi, shopKeys, useShop, useShopInvites } from '../../api/shop'
import type { InTheWay, Shift, Staff } from '../../api/types'
import { PhotoPicker } from '../../components/PhotoPicker'
import { LineIcon } from '../../components/LineIcon'
import { ServiceCircle } from '../../components/ServiceRow'
import { STEP_BACK } from '../../components/movements'
import { SavedLine } from '../../components/SavedLine'
import { Banner, Button, Card, EmptyState, ErrorBanner, ErrorState, Field, Loading, Note, Page, Sheet, Switch } from '../../components/ui'
import { useOneAtATime, useSavedTick } from '../../components/useSavedTick'
import { t, useT } from '../../i18n'
import { clock12, dateTimeIst, timeIst, weekdayName } from '../../lib/ist'
import { formatPhone, normalizePhone } from '../../lib/phone'
import { TellThem } from '../team/TellThem'
import { WalkInAtInvite } from '../team/WalkInAtInvite'
import { can } from '../../lib/roles'
import { AskedHere } from '../help/HowTo'
import { dayLink } from '../day/Today'
import { loginText } from './Staff'
import { inTurn } from './inTurn'
import { useWholeWords } from './useWholeWords'
import { useSession } from '../../store/session'
import { unsavedWarning, useReportUnsaved, useUnsavedParts } from '../../lib/unsaved'
import { cameFrom } from '../shop/Register'
import { serviceName } from '../../lib/serviceName'

/** Every change on this page reloads the barber list, so the next change sends the newest version. */
function useAfterChange() {
  const qc = useQueryClient()
  return () => refreshSalonWork(qc, SETUP_KEYS)
}

/** A change of this barber, in its turn (inTurn.ts), and what it gave is in the list at once. `change` takes no version: the server asks for none. */
function useStaffChange(s: Staff) {
  const qc = useQueryClient()
  return (change: (version: number) => Promise<Staff>): Promise<Staff> =>
    inTurn(s.id, s.version, async (version) => {
      const saved = await change(version)
      // A read that began before this change would bring the old version back
      await qc.cancelQueries({ queryKey: salonKeys.staff })
      qc.setQueryData<Staff[]>(salonKeys.staff, (list) => list?.map((x) => (x.id === s.id ? { ...x, ...saved } : x)))
      return saved
    }, change.length > 0)
}

/** One barber: name and on/off, photo, his sign-in, the services he does and his weekly hours. */
export function StaffDetail() {
  const t = useT()
  const { id } = useParams()
  const staff = useStaff()
  const shop = useShop()
  const edit = can(shop.myRole).editSetup
  const location = useLocation()
  // Back where his page was opened from (Today's setup card: "Open Ravi"), else the barbers
  const back = cameFrom(location, '/setup/staff')
  // A name, phone, services or hours changed and not saved: Back and Help ask first
  const [unsaved, report] = useUnsavedParts()
  if (staff.isPending) return <Loading />
  // Only without any list: one that can't be read again (no internet right after a save) never takes the page, and what was typed, away
  if (!staff.data) return <ErrorState message={messageOf(staff.error)} onRetry={() => staff.refetch()} />
  const s = staff.data.find((x) => x.id === id)
  if (!s) {
    return (
      <Page back={back} title={t('setup.barberTitle')}>
        <EmptyState title={t('setup.barberGone')} />
      </Page>
    )
  }
  return (
    <Page back={back} title={s.name} leaveWarning={unsavedWarning(unsaved)}>
      {/* Each form keeps what was typed; it saves with the newest version the list has. */}
      <Fragment key={s.id}>
        <NameAndActive s={s} edit={edit} onDirty={report} />
        {edit && <StaffPhoto s={s} />}
        {/* Barbers' sign-in phones come only to the owner */}
        {edit && <Login s={s} edit={edit} onDirty={report} />}
        <Skills s={s} edit={edit} onDirty={report} />
        <BestAt s={s} edit={shop.myRole === 'OWNER'} />
        <Hours s={s} edit={edit} onDirty={report} />
        {shop.myRole === 'OWNER' && <RemoveBarber s={s} />}
        <AskedHere ids={['replaceStaff']} />
      </Fragment>
    </Page>
  )
}

/**
 * 404 NO_SHOP: whoever sent it isn't in the salon any more (it was handed over a moment ago). The shop is read again, and the gate
 * takes them where everybody without a salon goes.
 */
function useLeftSalon() {
  const qc = useQueryClient()
  return (e: unknown) => {
    if (isApiError(e, 'NO_SHOP')) void qc.invalidateQueries({ queryKey: ['shop'] })
  }
}

function useSaver() {
  const t = useT()
  const leftSalon = useLeftSalon()
  const after = useAfterChange()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** The last change got no answer (no internet): the same again may well work */
  const [noAnswer, setNoAnswer] = useState(false)
  /** Refused because of bookings still to come (409 STAFF_HAS_BOOKINGS) */
  const [hasBookings, setHasBookings] = useState(false)
  const [saved, setSaved] = useState<string | null>(null)
  // New hours or services that would strand upcoming bookings (409 BOOKINGS_IN_THE_WAY lists them)
  const [inTheWay, setInTheWay] = useState<InTheWay[] | null>(null)
  const one = useOneAtATime()
  /** `refused`: this change's own words for a refusal, if it has any; false: nothing to say, the change goes on by itself. */
  async function run(call: () => Promise<unknown>, message = t('setup.saved'), refused?: (e: unknown) => string | false | null) {
    if (!one.start()) return
    setBusy(true)
    setError(null)
    setSaved(null)
    setInTheWay(null)
    try {
      await call()
      setSaved(message)
    } catch (e) {
      leftSalon(e)
      setNoAnswer(isApiError(e, 'NETWORK'))
      setHasBookings(isApiError(e, 'STAFF_HAS_BOOKINGS'))
      const own = refused?.(e) ?? null
      setError(own === false ? null : (own ?? (isApiError(e, 'STAFF_CHANGED') ? t('setup.barberChanged') : explain(e))))
      if (isApiError(e, 'BOOKINGS_IN_THE_WAY')) {
        const list = e.details.appointments
        setInTheWay(Array.isArray(list) ? (list as InTheWay[]) : [])
      }
    } finally {
      one.end()
      setBusy(false)
      await after()
    }
  }
  return { busy, error, noAnswer, hasBookings, saved, inTheWay, run }
}

/** The bookings a change would strand, each a link that opens it on its day's board (to give to another barber or cancel). */
export function BookingsInTheWay({ list }: { list: InTheWay[] | null }) {
  const t = useT()
  if (!list || list.length === 0) return null
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-warn/50 p-3">
      <p className="font-semibold">{t('setup.bookingsInTheWay', { count: list.length })}</p>
      <p className="text-sm text-muted">{t('setup.bookingsInTheWayHint')}</p>
      <ul className="flex flex-col gap-1 text-sm">
        {list.map((a) => (
          <li key={a.id}>
            <Link className="text-link underline" to={dayLink(a)}>
              {dateTimeIst(a.startsAt)}–{timeIst(a.endsAt)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Remove a barber for good (a contract barber who won't come back): out of the list, his sign-in goes, his past
 * bookings keep his name. Switching him off above keeps him for when he returns. The owner only.
 */
function RemoveBarber({ s }: { s: Staff }) {
  const t = useT()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const leftSalon = useLeftSalon()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [booked, setBooked] = useState(false)
  async function remove() {
    setBusy(true)
    setError(null)
    setBooked(false)
    try {
      await setupApi.removeStaff(s.id)
      navigate('/setup/staff', { replace: true })
      await refreshSalonWork(qc, SETUP_KEYS)
    } catch (e) {
      leftSalon(e)
      setError(explain(e))
      setBooked(isApiError(e, 'STAFF_HAS_BOOKINGS'))
      setBusy(false)
    }
  }
  return (
    <Card className="flex flex-col gap-2">
      <p className="font-medium">{t('setup.removeNameTitle', { name: s.name })}</p>
      <p className="text-sm text-muted">
        {t('setup.removeHint')}
      </p>
      {asking ? (
        <>
          <p className="text-sm">{t('setup.removeConfirm', { name: s.name })}</p>
          <Button variant="danger" busy={busy} onClick={remove}>
            {t('setup.removeNameButton', { name: s.name })}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => setAsking(false)}>
            {t('setup.keepHim', { name: s.name })}
          </Button>
        </>
      ) : (
        <Button variant="secondary" onClick={() => setAsking(true)}>
          {t('setup.removeBarber')}
        </Button>
      )}
      {/* Bookings in the way: the way to them instead of "Still not working?" */}
      {error && (booked ? <Banner tone="bad">{error}</Banner> : <ErrorBanner message={error} />)}
      {booked && <SeeTheirBookings s={s} />}
    </Card>
  )
}

/** 409 STAFF_HAS_BOOKINGS ("Remove", "Working here" off): to the bookings that are in the way, theirs only, and from there back here. */
function SeeTheirBookings({ s }: { s: Staff }) {
  const t = useT()
  return (
    <Link
      to={`/salon/bookings?staff=${s.id}`}
      className="inline-flex min-h-12 items-center justify-center rounded-xl border border-edge bg-raised px-4 text-center font-semibold hover:bg-line"
    >
      {t('setup.seeTheirBookings', { name: s.name })}
    </Link>
  )
}

/** Told whether a part of the page holds changes not saved yet (the page asks before leaving then). */
type OnDirty = (part: string, dirty: boolean) => void

function NameAndActive({ s, edit, onDirty }: { s: Staff; edit: boolean; onDirty?: OnDirty }) {
  const t = useT()
  const [name, setName] = useState(s.name)
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { busy, error, noAnswer, hasBookings, saved, run } = useSaver()
  const change = useStaffChange(s)
  /** What the error below is about: the name, or "Working here" */
  const [triedName, setTriedName] = useState(false)
  const changed = name.trim() !== s.name
  const tick = useSavedTick(name, changed, true)
  const [asking, setAsking] = useState(false)
  /** The name customers don't see "Woman" under any more */
  const [ended, setEnded] = useState<string | null>(null)
  /** Somebody else has this profile now: they need an invitation of their own to sign in */
  const [toInvite, setToInvite] = useState<string | null>(null)
  const said = useRef<HTMLDivElement>(null)
  const savedLine = useRef<HTMLDivElement>(null)
  const [answered, setAnswered] = useState(false)
  // After the question the button is gone: what came of it has the focus
  useEffect(() => {
    if (!answered || busy) return
    setAnswered(false)
    ;(said.current?.hasChildNodes() ? said : savedLine).current?.focus()
  }, [answered, busy])
  const typed = name.trim().replace(/\s+/g, ' ')
  // Only spaces, small and capital letters: the same person, whoever it is (as the server compares them)
  const letters = (n: string) => n.replace(/[\s\p{Z}]+/gu, '').toLowerCase()
  const another = letters(typed) !== letters(s.name)
  const myPhone = useSession((x) => x.user?.phone ?? null)
  const own = myPhone !== null && s.loginPhone === myPhone
  const saveName = async (samePerson?: boolean) => {
    setEnded(null)
    setToInvite(null)
    setTriedName(true)
    tick.over()
    // The question became due since this screen was read (a booking by name came in): nothing was saved, and it is asked now.
    // Only for a save without an answer, so it can't go round
    const due = (e: unknown) => samePerson === undefined && isApiError(e, 'SAME_PERSON_NEEDED')
    let ask = false
    await run(
      async () => {
        const now = await change((version) => setupApi.updateStaff(s.id, version, { name: name.trim(), ...(samePerson !== undefined && { samePerson }) })).catch(async (e: unknown) => {
          if (due(e)) {
            // What the question says of this profile has to be as it is now: when that can't be read, its error is said and nothing asked
            await qc.cancelQueries({ queryKey: salonKeys.staff })
            qc.setQueryData(salonKeys.staff, await setupApi.staff())
          }
          throw e
        })
        tick.show(name)
        if (now.womanTickEnded) setEnded(now.name)
        if (samePerson === false) {
          if (!now.loginPhone && !now.invitedPhone) setToInvite(now.name)
          // The sign-in or the invitation of the one before is gone: also from Team and the waiting invitations
          void qc.invalidateQueries({ queryKey: shopKeys.invites })
          refreshLeave(qc)   // and a leave request of theirs that waited
        }
        void qc.invalidateQueries({ queryKey: pageKey })
      },
      undefined,
      (e) => {
        if (due(e)) {
          ask = true
          return false
        }
        // A hand-over at the same moment
        return isApiError(e, 'SHOP_OWNER') ? t('setup.ownerNow', { name: s.name }) : null
      },
    )
    if (ask) setAsking(true)
    return ask
  }
  const answer = async (samePerson: boolean) => {
    setAsking(false)
    await saveName(samePerson)
    setAnswered(true)
  }
  const save = () => (s.askSamePerson && another ? setAsking(true) : void saveName())
  /** "Try again" goes with its error: what comes of it has the focus, as after the question */
  const again = async () => {
    if (s.askSamePerson && another) return setAsking(true)
    if (!(await saveName())) setAnswered(true)
  }
  useReportUnsaved(onDirty, 'name', edit && changed)
  return (
    <Card className="flex flex-col gap-3">
      <Field id="staff-edit-name" label={t('setup.barberName')} value={name} maxLength={60} disabled={!edit} onChange={(e) => setName(e.target.value)} />
      {edit && (changed || tick.done) && (
        <Button busy={busy} progress={tick.progress} missing={name.trim().length < 2 ? 'staff-edit-name' : null} onClick={save}>
          {t('setup.saveName')}
        </Button>
      )}
      {saved && triedName && !error && (
        <SavedLine ref={savedLine} quiet={tick.done || changed}>
          {saved}
        </SavedLine>
      )}
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-medium">{t('setup.workingHere')}</p>
          <p className="text-sm text-muted">{t('setup.workingHereHint', { name: s.name })}</p>
        </div>
        <Switch
          label={t('setup.workingHere')}
          checked={s.active}
          disabled={!edit || busy}
          onChange={(on) => { setEnded(null); setToInvite(null); setTriedName(false); void run(() => change((version) => setupApi.updateStaff(s.id, version, { active: on }))) }}
        />
      </div>
      <div ref={said} tabIndex={-1} className="flex flex-col gap-3 outline-none empty:hidden">
        {error && !hasBookings && <ErrorBanner message={error} onRetry={noAnswer && triedName && changed && !busy ? () => void again() : undefined} />}
        {error && hasBookings && (
          <>
            <Banner tone="bad">{error}</Banner>
            <SeeTheirBookings s={s} />
          </>
        )}
        {saved && !triedName && !error && <Banner tone="good">{saved}</Banner>}
        {ended && !error && (
          <>
            <Note tone="warn" icon="warn">
              {t('setup.womanEnded', { name: ended })}
            </Note>
            <Button variant="secondary" className="font-semibold" onClick={() => navigate('/setup/page/good-to-know', { state: { from: `/setup/staff/${s.id}` } })}>
              {t('page.womenStaff')}
            </Button>
          </>
        )}
        {toInvite && !error && !s.loginPhone && !s.invitedPhone && (
          <Button variant="secondary" className="font-semibold" onClick={() => document.getElementById('staff-phone')?.focus()}>
            {t('setup.inviteNew', { name: toInvite })}
          </Button>
        )}
      </div>
      {asking && <SamePerson s={s} own={own} name={typed} onAnswer={(same) => void answer(same)} onClose={() => setAsking(false)} />}
    </Card>
  )
}

/**
 * Another name where the server says it matters who it is (`askSamePerson`, or 409 SAME_PERSON_NEEDED): corrected, or another
 * person? Asked before it is saved, with nothing chosen beforehand. Closed without an answer nothing is saved, and the name stays typed.
 * Under "Somebody else" stands everything that then happens, for this profile: a man's never speaks of "Woman", and the sign-in only
 * when there is one. That it can't be undone stands right over the button: whatever the text size, whoever can tap it has it in sight.
 */
function SamePerson({ s, own, name, onAnswer, onClose }: { s: Staff; own: boolean; name: string; onAnswer: (same: boolean) => void; onClose: () => void }) {
  const t = useT()
  const before = s.name
  const happens = [
    t('setup.sameNoTold', { name: before }),
    s.woman && t('setup.sameNoWoman'),
    t('setup.sameNoFace', { name: before, bestAt: t('barber.bestAt') }),
    own ? t('setup.sameNoOwn') : s.loginPhone && t('setup.sameNoSignIn', { name: before, phone: formatPhone(s.loginPhone) }),
    s.invitedPhone && t('setup.sameNoInvite', { phone: formatPhone(s.invitedPhone) }),
  ].filter((x): x is string => Boolean(x))
  return (
    <Sheet stepBack={STEP_BACK} open title={t('setup.sameTitle')} onClose={onClose} help={false}>
      <div className="flex flex-col gap-3">
        <p className="-mt-2 text-lg leading-snug font-semibold break-words">
          {before} → {name}
        </p>
        <Button variant="secondary" className="font-semibold" onClick={() => onAnswer(true)}>
          {t('setup.sameYes')}
        </Button>
        <div className="flex flex-col gap-2 rounded-2xl border border-edge p-3 leading-snug">
          <p id="same-undo" className="flex items-center gap-2 font-semibold">
            <span className="shrink-0 text-warn">
              <LineIcon name="warn" size={20} />
            </span>
            <span className="min-w-0 break-words">{t('setup.sameNoUndo')}</span>
          </p>
          <Button variant="secondary" className="font-semibold" aria-describedby="same-undo same-no" onClick={() => onAnswer(false)}>
            {t('setup.sameNo')}
          </Button>
          <ul id="same-no" className="ml-5 flex list-disc flex-col gap-1 break-words text-muted">
            {happens.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      </div>
    </Sheet>
  )
}

/**
 * His photo. Customers now choose a barber by it, so without one the page says so (asked for, never forced), and it
 * always says to ask him first: it is his face that customers see.
 */
function StaffPhoto({ s }: { s: Staff }) {
  const t = useT()
  const after = useAfterChange()
  const change = useStaffChange(s)
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // The hint promises "if he changes his mind, remove it", so the button is here (the photo can be added again)
  async function removePhoto() {
    setRemoving(true)
    setError(null)
    try {
      await change(() => setupApi.setPhoto(s.id, null))
      await after()
    } catch (e) {
      setError(explain(e))
    } finally {
      setRemoving(false)
    }
  }
  return (
    <Card className="flex flex-col gap-3">
      {!s.photoFileId && (
        <div className="flex items-start gap-3 rounded-2xl border border-line bg-raised p-3 text-sm">
          <span className="mt-0.5 text-link">
            <LineIcon name="camera" />
          </span>
          <p className="min-w-0 break-words">{t('barber.photoWhy', { name: s.name })}</p>
        </div>
      )}
      <PhotoPicker
        label={t('setup.photoLabel')}
        hint={t('barber.photoOk', { name: s.name })}
        capture="environment"
        fileId={s.photoFileId}
        upload={async (photo) => {
          const file = await fileApi.upload(photo, 'barber.jpg', 'STAFF_PHOTO')
          await change(() => setupApi.setPhoto(s.id, file.id))
          await after()
        }}
      />
      {s.photoFileId && (
        <Button variant="secondary" busy={removing} onClick={removePhoto}>
          {t('barber.photoRemove')}
        </Button>
      )}
      {error && <ErrorBanner message={error} />}
    </Card>
  )
}

function Login({ s, edit, onDirty }: { s: Staff; edit: boolean; onDirty?: OnDirty }) {
  const t = useT()
  const [phone, setPhone] = useState('')
  const qc = useQueryClient()
  const [walkIns, setWalkIns] = useState(false)
  // Whether the invitation waiting for him lets him add walk-ins (missing from an older backend: no switch then)
  const waiting = useShopInvites().data?.find((v) => v.staffId === s.id)
  // Who may add walk-ins sees everyone's bookings, others only their own (SalonAccess.seesAll)
  const everyone = s.invitedPhone ? waiting?.walkIns === true : !s.loginPhone && walkIns
  const checkNumber = everyone ? t('team.checkNumber') : t('setup.checkNumberOwn', { name: s.name })
  /** An invitation made, changed or taken back: the list of those waiting is read again too. */
  const invite = (call: () => Promise<unknown>, message?: string) =>
    run(async () => {
      try {
        await call()
      } finally {
        await qc.invalidateQueries({ queryKey: shopKeys.invites })
      }
    }, message)
  const { busy, error, saved, run } = useSaver()
  const change = useStaffChange(s)
  // A number typed but not invited yet (it stays typed after inviting only when the invitation failed)
  useReportUnsaved(onDirty, 'phone', edit && phone.trim() !== '' && !s.loginPhone && !s.invitedPhone)
  const myPhone = useSession((x) => x.user?.phone ?? null)
  const normalized = normalizePhone(phone)
  if (myPhone !== null && s.loginPhone === myPhone) {
    // The owner's own profile: his sign-in stays on it (he couldn't invite his own number back)
    return (
      <Card>
        <p className="font-medium">{t('setup.ownProfile')}</p>
        <p className="text-sm text-muted">
          {t('setup.ownProfileHint')}
        </p>
      </Card>
    )
  }
  return (
    <Card className="flex flex-col gap-3">
      <div>
        <p className="font-medium">{t('setup.hisSignIn')}</p>
        <p className="text-sm text-muted">{t(everyone ? 'setup.signInHintAll' : 'setup.signInHint', { name: s.name })}</p>
        <p className="text-sm font-semibold">{s.invitedPhone ? t('setup.invitedWaiting', { phone: formatPhone(s.invitedPhone) }) : loginText(s.loginPhone)}</p>
      </div>
      {edit &&
        (s.loginPhone ? (
          <Button variant="secondary" busy={busy} onClick={() => run(() => change(() => setupApi.unlinkLogin(s.id)), t('setup.signInRemoved', { name: s.name }))}>
            {t('setup.removeSignIn')}
          </Button>
        ) : s.invitedPhone ? (
          <>
            <p className="text-sm text-muted">{checkNumber}</p>
            {waiting?.walkIns !== undefined && (
              <WalkInAtInvite name={s.name} checked={waiting.walkIns} disabled={busy} onChange={(on) => invite(() => change(() => setupApi.linkLogin(s.id, s.invitedPhone!, on)))} />
            )}
            <Button
              variant="secondary"
              busy={busy}
              onClick={() =>
                invite(async () => {
                  await change(() => setupApi.unlinkLogin(s.id))
                  setWalkIns(false)
                }, t('setup.invitationCancelled'))
              }
            >
              {t('setup.cancelInvitation')}
            </Button>
          </>
        ) : (
          <>
            <Field id="staff-phone" label={t('setup.hisMobile')} type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} hint={checkNumber} />
            <WalkInAtInvite name={s.name} checked={walkIns} onChange={setWalkIns} />
            <Button
              variant="secondary"
              busy={busy}
              missing={normalized ? null : 'staff-phone'}
              onClick={() =>
                invite(() => change(() => setupApi.linkLogin(s.id, normalized!, walkIns)), t('setup.invitationSent', { name: s.name }))
              }
            >
              {t('setup.inviteHim')}
            </Button>
          </>
        ))}
      {error && <ErrorBanner message={error} />}
      {saved && !error && <Banner tone="good">{saved}</Banner>}
      {/* Waiting for him: the owner tells him which app and number, on WhatsApp in one tap */}
      {edit && s.invitedPhone && <TellThem phone={s.invitedPhone} name={s.name} />}
    </Card>
  )
}

function Skills({ s, edit, onDirty }: { s: Staff; edit: boolean; onDirty?: OnDirty }) {
  const t = useT()
  const services = useServices()
  const [picked, setPicked] = useState<string[]>(s.serviceIds)
  const { busy, error, saved, inTheWay, run } = useSaver()
  const change = useStaffChange(s)
  const changed = picked.length !== s.serviceIds.length || picked.some((p) => !s.serviceIds.includes(p))
  useReportUnsaved(onDirty, 'services', edit && changed)
  const form = picked.join()
  const tick = useSavedTick(form, changed, true)
  const save = () => {
    tick.over()
    void run(async () => {
      await change((version) => setupApi.setServices(s.id, version, picked))
      tick.show(form)
    })
  }
  const list = services.data?.filter((v) => v.active || s.serviceIds.includes(v.id)) ?? []
  return (
    <Card className="flex flex-col gap-3">
      <p className="font-medium">{t('setup.servicesHeDoes', { name: s.name })}</p>
      {services.isPending ? (
        <Loading />
      ) : list.length === 0 ? (
        <p className="text-sm text-muted">{t('setup.addServicesFirst')}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {list.map((v) => (
            <li key={v.id}>
              <label className="flex min-h-12 items-center gap-3">
                <input
                  type="checkbox"
                  className="tick"
                  disabled={!edit}
                  checked={picked.includes(v.id)}
                  onChange={() => setPicked((p) => (p.includes(v.id) ? p.filter((x) => x !== v.id) : [...p, v.id]))}
                />
                {serviceName(v.name)}
                {!v.active && <span className="text-xs text-muted">{t('setup.switchedOff')}</span>}
              </label>
            </li>
          ))}
        </ul>
      )}
      {edit && (changed || tick.done) && (
        <Button busy={busy} progress={tick.progress} onClick={save}>
          {t('setup.saveServices')}
        </Button>
      )}
      {saved && !error && <SavedLine quiet={tick.done || changed}>{saved}</SavedLine>}
      {error && <ErrorBanner message={error} />}
      <BookingsInTheWay list={inTheWay} />
    </Card>
  )
}

/** The most "Best at" services a barber has (SetBestAt in the backend). */
const BEST_MAX = 3

/**
 * "Best at": up to 3 of the services he does, tapped and saved at once (design 2.15 to 2.17). Customers see them when
 * they choose a barber. The owner picks; a helper sees them. A 4th tap does nothing but say why; two phones at once:
 * the second save is refused (STAFF_CHANGED) and the page shows the list as it is now.
 */
function BestAt({ s, edit }: { s: Staff; edit: boolean }) {
  const t = useT()
  const services = useServices()
  const after = useAfterChange()
  const change = useStaffChange(s)
  const [error, setError] = useState<string | null>(null)
  const [full, setFull] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  // Only services he does and that are on: the backend takes nothing else
  const list = services.data?.filter((v) => v.active && s.serviceIds.includes(v.id)) ?? []
  const picked = (s.bestAt ?? []).filter((id) => list.some((v) => v.id === id))
  const tiles = useWholeWords(list.map((v) => serviceName(v.name)).join('\n'))
  async function toggle(id: string) {
    if (busy) return
    const on = picked.includes(id)
    if (!on && picked.length >= BEST_MAX) {
      setFull(true)
      return
    }
    setFull(false)
    setError(null)
    setBusy(id)
    try {
      await change((version) => setupApi.setBestAt(s.id, version, on ? picked.filter((x) => x !== id) : [...picked, id]))
    } catch (e) {
      setError(isApiError(e, 'STAFF_CHANGED') ? t('setup.barberChanged') : explain(e))
    } finally {
      setBusy(null)
      await after()
    }
  }
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">{t('barber.bestAt')}</h2>
        {list.length > 0 && (
          <span className={`shrink-0 text-sm font-semibold ${picked.length >= BEST_MAX ? 'text-link' : 'text-muted'}`}>{t('barber.bestCount', { count: picked.length })}</span>
        )}
      </div>
      {services.isPending ? (
        <Loading />
      ) : list.length === 0 ? (
        <p className="text-sm text-muted">{t('barber.bestNoServices', { name: s.name })}</p>
      ) : (
        <>
          <p className="text-sm text-muted">{t('barber.bestHint')}</p>
          <div ref={tiles} role="group" aria-label={t('barber.bestAt')} className="grid grid-cols-3 gap-2 data-two:grid-cols-2">
            {list.map((v) => {
              const on = picked.includes(v.id)
              const quiet = !on && picked.length >= BEST_MAX
              return (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={on}
                  disabled={!edit}
                  aria-busy={busy === v.id || undefined}
                  onClick={() => void toggle(v.id)}
                  className={`relative flex min-h-[92px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border-2 px-0.5 py-2 text-center text-[13px] leading-tight font-semibold ${
                    on ? 'border-brand bg-brand-deep text-brand-deep-ink' : `border-line bg-bg ${quiet ? 'text-muted' : ''}`
                  }`}
                >
                  <ServiceCircle service={v} quiet={quiet} />
                  <span data-name className="max-w-full break-words">{serviceName(v.name)}</span>
                  {on && (
                    <span aria-hidden className="absolute top-1.5 right-1.5">
                      <LineIcon name="check" size={18} />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          {full && (
            <p role="status" className="text-sm text-link">
              {t('barber.bestFull')}
            </p>
          )}
        </>
      )}
      {error && <ErrorBanner message={error} />}
    </Card>
  )
}

type Week = Record<number, Array<{ start: string; end: string }>>

export function toWeek(hours: Shift[]): Week {
  const w: Week = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] }
  for (const h of hours) w[h.weekday]?.push({ start: h.start, end: h.end })
  return w
}

export function fromWeek(w: Week): Shift[] {
  return Object.entries(w).flatMap(([d, shifts]) => shifts.map((x) => ({ weekday: Number(d), start: x.start, end: x.end })))
}

/** Where "Add hours" starts a day, and the usual closing time. */
const DAY_START = '10:00'
const CLOSING = '20:00'

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

/**
 * The day after "Add hours" (10:00–20:00) or "Add a second shift". The second shift always leaves an hour's break
 * after the first: 10:00–14:00 gets 15:00–20:00 (till closing). When the first already runs to closing (or later),
 * it is cut at its middle with the hour between, so 10:00–20:00 becomes 10:00–15:00 and 16:00–20:00. A first shift
 * too late or too short for that gets the second after it, still an hour later, up to midnight, or else before it.
 * Nothing overlaps; the owner adjusts the times after.
 */
export function withSecondShift(day: Array<{ start: string; end: string }>): Array<{ start: string; end: string }> {
  const [first] = day
  if (!first) return [{ start: DAY_START, end: CLOSING }]
  const start = toMin(first.start)
  const end = toMin(first.end)
  const BREAK = 60
  const MIDNIGHT = 24 * 60
  // An hour's break, then at least an hour of work before closing
  if (end + BREAK + 60 <= toMin(CLOSING)) return [first, { start: toTime(end + BREAK), end: CLOSING }]
  if (first.end >= CLOSING) {
    // Cut at the middle (15-minute steps), keeping at least an hour on each side of the hour's break
    const middle = Math.floor((start + end) / 2 / 15) * 15
    if (middle - start >= 60 && end - (middle + BREAK) >= 60) {
      return [{ ...first, end: toTime(middle) }, { start: toTime(middle + BREAK), end: first.end }]
    }
  }
  // After it, an hour later, if the day has room for an hour's work; else before it, an hour earlier
  if (end + BREAK + 60 <= MIDNIGHT) return [first, { start: toTime(end + BREAK), end: toTime(Math.min(end + BREAK + 4 * 60, MIDNIGHT)) }]
  if (start - BREAK >= 60) return [{ start: toTime(Math.max(0, start - BREAK - 4 * 60)), end: toTime(start - BREAK) }, first]
  // (Only a shift of nearly the whole day gets here, and that one is cut above)
  return day
}

/** Problems with a week before sending: end after start, 15-minute steps, shifts in a day not overlapping. */
export function checkWeek(w: Week): string | null {
  for (const [d, shifts] of Object.entries(w)) {
    const day = weekdayName(Number(d))
    const sorted = [...shifts].sort((a, b) => a.start.localeCompare(b.start))
    for (const [i, x] of sorted.entries()) {
      if (!x.start || !x.end) return t('setup.dayFillBothTimes', { day })
      if (x.end <= x.start) return t('setup.dayEndAfterStart', { day })
      if (![x.start, x.end].every((v) => Number(v.split(':')[1]) % 15 === 0)) return t('setup.dayUse15Steps', { day })
      const next = sorted.at(i + 1)
      if (next && next.start < x.end) return t('setup.dayShiftsOverlap', { day })
    }
  }
  return null
}

function Hours({ s, edit, onDirty }: { s: Staff; edit: boolean; onDirty?: OnDirty }) {
  const t = useT()
  const [week, setWeek] = useState<Week>(() => toWeek(s.hours))
  const salonHours = useSalonHours()
  const salonDays = salonHours.data?.days ?? []
  const { busy, error, saved, inTheWay, run } = useSaver()
  const changeStaff = useStaffChange(s)
  const problem = checkWeek(week)
  const changed = JSON.stringify(fromWeek(week)) !== JSON.stringify(fromWeek(toWeek(s.hours)))
  useReportUnsaved(onDirty, 'hours', edit && changed)
  const form = JSON.stringify(week)
  const tick = useSavedTick(form, changed, true)
  const save = () => {
    tick.over()
    void run(async () => {
      await changeStaff((version) => setupApi.setStaffHours(s.id, version, fromWeek(week)))
      tick.show(form)
    })
  }
  const setShift = (d: number, i: number, k: 'start' | 'end', v: string) =>
    setWeek({ ...week, [d]: week[d].map((x, j) => (j === i ? { ...x, [k]: v } : x)) })
  const [same, setSame] = useState<'monday' | 'salon' | null>(null)
  // Nothing to copy: the times are the same already, which is said (else the button seems dead)
  const change = (next: Week, by: 'monday' | 'salon') => {
    const already = JSON.stringify(fromWeek(next)) === JSON.stringify(fromWeek(week))
    setSame(already ? by : null)
    if (!already) setWeek(next)
  }
  const copyMonday = () => {
    const mon = week[1]
    change({ 1: mon, 2: [...mon], 3: [...mon], 4: [...mon], 5: [...mon], 6: [...mon], 7: week[7] }, 'monday')
  }
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="font-medium">{t('setup.weeklyHours')}</p>
        {edit && week[1].length > 0 && (
          <button type="button" className="text-sm text-link underline" onClick={copyMonday}>
            {t('setup.copyMonday')}
          </button>
        )}
      </div>
      {same === 'monday' && <p role="status" className="text-sm text-good">{t('setup.sameAlready')}</p>}
      {salonDays.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted">{t('setup.fitInside')}</p>
          {edit && (
            <button type="button" className="self-start text-sm text-link underline" onClick={() => change(toWeek(salonShifts(salonDays)), 'salon')}>
              {t('setup.useSalonHours')}
            </button>
          )}
          {same === 'salon' && <p role="status" className="text-sm text-good">{t('setup.sameAlready')}</p>}
        </div>
      )}
      <ul className="flex flex-col gap-3">
        {[1, 2, 3, 4, 5, 6, 7].map((d) => (
          <li key={d} className="flex flex-col gap-2 border-b border-line pb-3 last:border-0">
            <div className="flex items-center justify-between">
              <span className="w-12 font-medium">{weekdayName(d)}</span>
              {week[d].length === 0 && <span className="flex-1 text-sm text-muted">{t('setup.dayOff')}</span>}
              {edit && week[d].length < 2 && (
                <button
                  type="button"
                  className="text-sm text-link underline"
                  onClick={() => setWeek({ ...week, [d]: withSecondShift(week[d]) })}
                >
                  {week[d].length ? t('setup.addSecondShift') : t('setup.addHours')}
                </button>
              )}
            </div>
            {week[d].map((x, i) => (
              <div key={i} className="flex flex-col gap-1">
                {edit ? (
                  <>
                    <div className="grid grid-cols-2 items-end gap-2">
                      <Field id={`h-${d}-${i}-s`} label={t('setup.shiftFrom')} type="time" step={900} value={x.start} onChange={(e) => setShift(d, i, 'start', e.target.value)} />
                      {x.end === '24:00' ? (
                        <p className="flex min-h-12 items-center text-sm">{t('setup.toMidnight')}</p>
                      ) : (
                        <Field id={`h-${d}-${i}-e`} label={t('setup.shiftTo')} type="time" step={900} value={x.end} onChange={(e) => setShift(d, i, 'end', e.target.value)} />
                      )}
                    </div>
                    {/* Under the times, inside the card: the time boxes keep their whole width ("10:00 AM" in full) */}
                    <div className="flex items-center justify-between gap-2">
                      {/* A time box can't say 24:00, so midnight is its own choice */}
                      <label className="flex min-h-12 items-center gap-2 text-sm text-muted">
                        <input
                          type="checkbox"
                          className="tick"
                          checked={x.end === '24:00'}
                          onChange={(e) => setShift(d, i, 'end', e.target.checked ? '24:00' : '23:45')}
                        />
                        {t('setup.tillMidnight')}
                      </label>
                      <Button variant="ghost" className="min-h-12 w-12 shrink-0 px-0!" aria-label={t('setup.removeShift', { day: weekdayName(d) })} onClick={() => setWeek({ ...week, [d]: week[d].filter((_, j) => j !== i) })}>
                        <LineIcon name="x" size={20} />
                      </Button>
                    </div>
                  </>
                ) : (
                  <span className="text-sm">
                    {clock12(x.start)} – {clock12(x.end)}
                  </span>
                )}
              </div>
            ))}
          </li>
        ))}
      </ul>
      {edit && changed && problem && (
        <div id="staff-hours-problem" tabIndex={-1} className="rounded-xl">
          <Banner tone="warn">{problem}</Banner>
        </div>
      )}
      {edit && (changed || tick.done) && (
        <Button busy={busy} progress={tick.progress} missing={problem ? 'staff-hours-problem' : null} onClick={save}>
          {t('setup.saveBarberHours')}
        </Button>
      )}
      {saved && !error && <SavedLine quiet={tick.done || changed}>{saved}</SavedLine>}
      {error && <ErrorBanner message={error} />}
      <BookingsInTheWay list={inTheWay} />
    </Card>
  )
}
