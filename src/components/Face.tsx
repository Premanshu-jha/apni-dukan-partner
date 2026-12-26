import { usePhotoLink } from '../api/shop'

/** A person's photo; without one (or while it is read), the first letter of the name on the blue band, never a grey box. */
export function Face({ name, fileId, className = '' }: { name: string; fileId: string | null; className?: string }) {
  const link = usePhotoLink(fileId)
  return <FaceOf name={name} url={fileId ? (link.data?.url ?? null) : null} className={className} />
}

/** The same when the address of the photo is known already. */
export function FaceOf({ name, url, className = '' }: { name: string; url: string | null; className?: string }) {
  return url ? (
    <img src={url} alt="" className={`shrink-0 object-cover ${className}`} />
  ) : (
    <span aria-hidden className={`band flex shrink-0 items-center justify-center font-display font-bold text-white ${className}`}>
      {[...name.trim()][0]}
    </span>
  )
}
