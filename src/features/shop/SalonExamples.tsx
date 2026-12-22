import type { ReactNode } from 'react'
import { useT } from '../../i18n'

/**
 * Drawn examples before each sign-up photo (4.04b, 4.05, 4.10): one good picture and the usual mistakes, understood
 * without reading. Drawings, not photos: no real salon or person is shown, and they stay sharp on any phone.
 */
type Scene = 'front' | 'inside' | 'face' | 'poster'
type Look = 'good' | 'dark' | 'shaky' | 'cut' | 'face'

function Drawing({ scene, look }: { scene: Scene; look: Look }) {
  const filter = look === 'dark' ? 'brightness(0.28)' : look === 'shaky' ? 'blur(2.2px)' : undefined
  let body: ReactNode
  if (scene === 'front') {
    body = (
      <>
        <rect width="160" height="120" fill="#93b7dc" />
        <rect y="92" width="160" height="28" fill="#8a8f9c" />
        <rect x="22" y="30" width="116" height="64" rx="3" fill="#f2efe8" />
        <rect x="28" y="36" width="104" height="18" rx="2" fill="#1d3a6b" />
        <path d="M40 45h80" stroke="#f58a07" strokeWidth="5" strokeLinecap="round" strokeDasharray="10 5" />
        <rect x="66" y="60" width="28" height="34" fill="#5c6b84" />
        <rect x="32" y="62" width="26" height="20" fill="#bfd6ee" />
        <rect x="102" y="62" width="26" height="20" fill="#bfd6ee" />
      </>
    )
  } else if (scene === 'poster') {
    body = (
      <>
        <rect width="160" height="120" fill="#d9d4ca" />
        <rect x="44" y="12" width="72" height="96" rx="2" fill="#fff" stroke="#9aa0ab" strokeWidth="2" />
        <circle cx="80" cy="46" r="16" fill="#e7b18c" />
        <path d="M58 100c2-18 11-28 22-28s20 10 22 28z" fill="#3d5a8c" />
        <path d="M54 22h52" stroke="#f58a07" strokeWidth="4" />
      </>
    )
  } else if (scene === 'face') {
    body = (
      <>
        <rect width="160" height="120" fill="#6b7896" />
        <circle cx="80" cy="50" r="24" fill="#e2a982" />
        <path d="M56 44c2-18 12-26 24-26s22 8 24 26c-8-6-16-9-24-9s-16 3-24 9z" fill="#2b2420" />
        <path d="M40 120c4-26 20-40 40-40s36 14 40 40z" fill="#2f4a7a" />
      </>
    )
  } else {
    body = (
      <>
        <rect width="160" height="120" fill="#e8e1d6" />
        <rect x="18" y="14" width="40" height="54" rx="4" fill="#bcd3e8" stroke="#8a8f9c" strokeWidth="2" />
        <rect x="102" y="14" width="40" height="54" rx="4" fill="#bcd3e8" stroke="#8a8f9c" strokeWidth="2" />
        <path d="M24 72h28v22H24zM108 72h28v22h-28z" fill="#3a3f4a" />
        <path d="M38 94v18M122 94v18" stroke="#3a3f4a" strokeWidth="4" />
        <rect y="112" width="160" height="8" fill="#b9ae9c" />
        {look === 'face' && (
          <>
            <circle cx="38" cy="62" r="10" fill="#e2a982" />
            <path d="M26 92c1-12 6-18 12-18s11 6 12 18z" fill="#c0392b" />
          </>
        )}
      </>
    )
  }
  return (
    <g style={filter ? { filter } : undefined} transform={look === 'cut' ? 'rotate(-14 80 60) translate(34 -10)' : undefined}>
      {body}
    </g>
  )
}

function Mark({ good }: { good: boolean }) {
  return (
    <>
      <circle cx="16" cy="16" r="12" className={good ? 'fill-good' : 'fill-bad'} />
      {good ? (
        <path d="M10 16 l4 4 l8 -9" className="stroke-bg" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M11 11 l10 10 M21 11 l-10 10" className="stroke-bg" strokeWidth="3" fill="none" strokeLinecap="round" />
      )}
    </>
  )
}

function Picture({ scene, look, label, good, round = false }: { scene: Scene; look: Look; label: string; good: boolean; round?: boolean }) {
  return (
    <svg
      viewBox="0 0 160 120"
      role="img"
      aria-label={label}
      className={`w-full overflow-hidden border-[3px] ${round ? 'mx-auto aspect-square max-w-52 rounded-full' : 'rounded-2xl'} ${good ? 'border-good' : 'border-bad/70'}`}
      preserveAspectRatio="xMidYMid slice"
    >
      <Drawing scene={scene} look={look} />
      {!round && <Mark good={good} />}
    </svg>
  )
}

const BAD: Record<'front' | 'inside', Array<{ scene: Scene; look: Look; word: string }>> = {
  front: [
    { scene: 'front', look: 'dark', word: 'sign.badDark' },
    { scene: 'front', look: 'cut', word: 'sign.badCut' },
    { scene: 'poster', look: 'good', word: 'sign.badPoster' },
  ],
  inside: [
    { scene: 'inside', look: 'dark', word: 'sign.badDark' },
    { scene: 'inside', look: 'shaky', word: 'sign.badShaky' },
    { scene: 'inside', look: 'face', word: 'sign.badFace' },
  ],
}

/** "Like this", then "Not like this" with three mistakes; the owner's face has only the good one (4.04b). */
export function SalonExamples({ kind }: { kind: 'face' | 'front' | 'inside' }) {
  const t = useT()
  if (kind === 'face') {
    return (
      <section className="flex flex-col items-center gap-3 py-2" data-guide="face">
        <p className="font-semibold text-good">{t('sign.like')}</p>
        <Picture scene="face" look="good" label={t('sign.like')} good round />
      </section>
    )
  }
  return (
    <div className="flex flex-col gap-4" data-guide={kind}>
      <section>
        <p className="mb-2 font-semibold text-good">{t('sign.like')}</p>
        <Picture scene={kind} look="good" label={t('sign.like')} good />
      </section>
      <section>
        <p className="mb-2 font-semibold text-bad">{t('sign.notLike')}</p>
        <div className="grid grid-cols-3 gap-2">
          {BAD[kind].map((b) => (
            <figure key={b.word} className="min-w-0">
              <Picture scene={b.scene} look={b.look} label={t(b.word)} good={false} />
              <figcaption className="mt-1.5 block text-xs leading-snug [overflow-wrap:anywhere]">{t(b.word)}</figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  )
}

/** "Photos are taken now, with the camera. Not from the gallery." */
export function LiveOnly() {
  const t = useT()
  return (
    <p className="flex items-start gap-2 text-sm text-muted">
      <svg viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0 text-link" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
        <circle cx="12" cy="13" r="3.5" />
      </svg>
      <span>{t('sign.liveOnly')}</span>
    </p>
  )
}
