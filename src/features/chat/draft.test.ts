import { draftKey, forgetChatDrafts, useChatDraft } from './draft'

beforeEach(() => {
  window.localStorage.clear()
  useChatDraft.setState({ userId: null, draft: { text: '', topic: null, about: null } })
})

describe('what was typed in the chat', () => {
  it('is kept for this person on this phone, and read back', () => {
    useChatDraft.getState().open('u1')
    useChatDraft.getState().change({ text: 'Half written', topic: 'BOOKING' })
    useChatDraft.setState({ userId: null })
    useChatDraft.getState().open('u1')
    expect(useChatDraft.getState().draft).toMatchObject({ text: 'Half written', topic: 'BOOKING' })
  })

  it('is never shown to another person on the same phone', () => {
    useChatDraft.getState().open('u1')
    useChatDraft.getState().change({ text: 'Private' })
    useChatDraft.getState().open('u2')
    expect(useChatDraft.getState().draft.text).toBe('')
  })

  it('an empty draft leaves nothing behind', () => {
    useChatDraft.getState().open('u1')
    useChatDraft.getState().change({ text: 'x' })
    useChatDraft.getState().clear()
    expect(window.localStorage.getItem(draftKey('u1'))).toBeNull()
  })

  it('words typed in the older "Write to us" and "My requests" come along once, nothing lost', () => {
    window.localStorage.setItem('pd.helpDraft.u1', JSON.stringify({ subject: 'Photos', message: 'Old form words' }))
    window.localStorage.setItem('ad.requestDraft.u1.t1001', JSON.stringify('Reply I never sent'))
    useChatDraft.getState().open('u1')
    expect(useChatDraft.getState().draft.text).toBe('Old form words\n\nReply I never sent')
    expect(window.localStorage.getItem('pd.helpDraft.u1')).toBeNull()
    expect(window.localStorage.getItem('ad.requestDraft.u1.t1001')).toBeNull()
    expect(window.localStorage.getItem(draftKey('u1'))).toContain('Old form words')
  })

  it('words a screen\'s link filled into the old form, and never changed, are not brought along', () => {
    window.localStorage.setItem('pd.helpDraft.u1', JSON.stringify({ subject: 'Today', message: 'Auto', auto: { subject: 'Today', message: 'Auto' } }))
    useChatDraft.getState().open('u1')
    expect(useChatDraft.getState().draft.text).toBe('')
    expect(window.localStorage.getItem('pd.helpDraft.u1')).toBeNull()
  })

  it('signing out forgets drafts, recordings and what waited to be sent', () => {
    for (const k of ['pd.chatDraft.u1', 'pd.chatVoice.u1', 'pd.chatOut.u1', 'pd.helpDraft.u1']) window.localStorage.setItem(k, '1')
    window.localStorage.setItem('language', 'hi')
    forgetChatDrafts()
    expect(Object.keys(window.localStorage)).toEqual(['language'])
    expect(useChatDraft.getState().draft.text).toBe('')
  })
})
