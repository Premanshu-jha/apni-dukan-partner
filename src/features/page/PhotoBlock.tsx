import { useState, type ReactNode } from 'react'
import type { SalonAsCustomer } from '../../api/salonPage'
import { LineIcon } from '../../components/LineIcon'
import { useT } from '../../i18n'

/** The customer app's block of a salon's photos (its features/salon/PhotoBlock.tsx, c319a621), for "See it as a customer": a change there is made here too. */

interface SalonPhoto {
  url: string
  /** Its copy 640 px wide; null: only the big one */
  small: string | null
  where: 'outside' | 'inside'
}

/** Customers see this many of the inside photos, the first ones in the owner's order. */
const INSIDE_SHOWN = 3

export function photosOf(s: Pick<SalonAsCustomer['salon'], 'photoUrl' | 'photoSmallUrl' | 'insidePhotoUrls' | 'insidePhotoSmallUrls'>): SalonPhoto[] {
  const inside = s.insidePhotoUrls.map((url, i): SalonPhoto => ({ url, small: s.insidePhotoSmallUrls?.[i] ?? null, where: 'inside' })).slice(0, INSIDE_SHOWN)
  return s.photoUrl ? [{ url: s.photoUrl, small: s.photoSmallUrl ?? null, where: 'outside' }, ...inside] : inside
}

/** How they stand in the block, by how many there are. In px, not rem: there are no words on them to grow. */
const LAYOUT: Record<number, { block: string; first: string }> = {
  1: { block: '', first: '' },
  2: { block: 'grid-cols-[2fr_1fr]', first: '' },
  3: { block: 'grid-cols-[2fr_1fr] grid-rows-2', first: 'row-span-2' },
  4: { block: 'grid-cols-3 grid-rows-[150fr_88fr]', first: 'col-span-3' },
}

/** All of them at once, 240 px high whatever their number, the outside one first and largest. None at all: the band with the salon's first letters. */
export function PhotoBlock({ photos, name, onOpen }: { photos: SalonPhoto[]; name: string; onOpen: (index: number) => void }) {
  const t = useT()
  if (photos.length === 0) return <Letters name={name} className="flex h-24 w-full justify-end pr-4 text-[3rem]" />
  const { block, first } = LAYOUT[Math.min(photos.length, 4)]
  return (
    <div role="group" aria-label={t('customer.photosOf', { salon: name })} data-photos={photos.length} className={`grid h-[240px] gap-[2px] ${block}`}>
      {photos.slice(0, 4).map((p, i) => (
        <button
          key={`${i} ${p.url}`}
          type="button"
          onClick={() => onOpen(i)}
          aria-label={t(p.where === 'outside' ? 'customer.photoOutside' : 'customer.photoInside', { n: i + 1, total: photos.length })}
          className={`relative block min-h-0 min-w-0 overflow-hidden bg-raised focus-visible:z-10 ${i === 0 ? first : ''}`}
        >
          <Tile photo={p} first={i === 0} instead={p.where === 'outside' ? <Letters name={name} className="absolute inset-0 flex justify-center text-[48px]" /> : <Missing />} />
        </button>
      ))}
    </div>
  )
}

/** The small copy, then once the big one; neither: its place stays. A wide outside photo is cut from below, so the name board stays. */
function Tile({ photo: p, first, instead }: { photo: SalonPhoto; first: boolean; instead: ReactNode }) {
  const [failed, setFailed] = useState(0)
  const [tall, setTall] = useState(false)
  const tries = p.small && p.small !== p.url ? [p.small, p.url] : [p.url]
  if (failed >= tries.length) return instead
  return (
    <img
      key={tries[failed]}
      src={tries[failed]}
      alt=""
      decoding="async"
      fetchPriority={first ? 'high' : 'auto'}
      onLoad={(e) => setTall(e.currentTarget.naturalHeight > e.currentTarget.naturalWidth)}
      onError={() => setFailed((n) => n + 1)}
      className={`absolute inset-0 h-full w-full object-cover ${p.where === 'inside' ? 'object-center' : tall ? 'object-[50%_30%]' : 'object-[50%_10%]'}`}
    />
  )
}

const Missing = () => (
  <span aria-hidden className="absolute inset-0 flex items-center justify-center text-muted">
    <LineIcon name="image" size={28} />
  </span>
)

/** The first letters of the first two words, whole letters in every script ("శ్రీ" stays one, where the phone can tell). */
function initials(name: string): string {
  const letters = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null
  const first = (word: string) => (letters ? [...letters.segment(word)][0]?.segment : [...word][0]) ?? ''
  return name
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => first(word).toLocaleUpperCase())
    .join('')
}

const Letters = ({ name, className }: { name: string; className: string }) => (
  <span aria-hidden className={`band items-center font-display leading-none font-bold text-ink ${className}`}>
    {initials(name)}
  </span>
)
