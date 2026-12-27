/**
 * A salon's photos of the inside: at least 1 and at most 3, besides the one of the front. A salon that had more before this rule
 * keeps them all: it can put them in another order, take one again or remove one, and add one only once it has fewer than 3.
 */
export const INSIDE_MIN = 1
export const INSIDE_MAX = 3

/**
 * The list to save when `photo` is there: in the place of the one it was taken again for, else at the end. Never shorter than the
 * list the backend has. Null: there is no room for one more (nothing is left out to make some).
 */
export function insideWith(inside: string[], photo: string, replaces: string | null): string[] | null {
  if (inside.includes(photo)) return inside
  const at = replaces ? inside.indexOf(replaces) : -1
  if (at >= 0) return inside.map((x, i) => (i === at ? photo : x))
  return inside.length < INSIDE_MAX ? [...inside, photo] : null
}
