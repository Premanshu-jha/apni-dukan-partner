import { describe, expect, it } from 'vitest'
import en from '../../i18n/en/cards.json'
import { asBlob, dropDraft, keepDraft, readDraft, type OwnDraft } from './ownDraft'
import { reasonKey } from './reasons'
import { useSession } from '../../store/session'

const draft: OwnDraft = { photo: 'data:image/jpeg;base64,/9j/', ai: true, line: null, mine: false, words: '', showPhone: false, link: null, sending: true }

describe('his own photo', () => {
  it('has words for every reason, and OTHER for one it does not know', () => {
    const words = en as Record<string, string>
    for (const part of ['PICTURE', 'WORDS'] as const) expect(words[reasonKey(part, 'CONTACT').slice(6)]).toBeTruthy()
    expect(reasonKey('WORDS', 'NEWER_REASON')).toBe('cards.whyWordsOTHER')
    expect(reasonKey('PICTURE', undefined)).toBe('cards.whyPhotoOTHER')
  })

  it('is kept on the phone per salon and card, and dropped', () => {
    keepDraft('s1', 'NEXT_VISIT', draft)
    expect(readDraft('s1', 'NEXT_VISIT')).toEqual(draft)
    expect(readDraft('s1', 'BIRTHDAY')).toBeNull()
    dropDraft('s1', 'NEXT_VISIT')
    expect(readDraft('s1', 'NEXT_VISIT')).toBeNull()
  })

  it('does not stay for the next person after sign-out', () => {
    keepDraft('s1', 'NEXT_VISIT', draft)
    useSession.getState().signOut()
    expect(Object.keys(localStorage).filter((k) => k.startsWith('clozest-card-own:'))).toEqual([])
  })

  it('goes back to the file that is sent', () => {
    const blob = asBlob(draft.photo!)
    expect([blob.type, blob.size]).toEqual(['image/jpeg', 3])
  })
})
