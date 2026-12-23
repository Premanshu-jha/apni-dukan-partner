import { registrationLine } from './registrationLine'

describe('the registration line', () => {
  it('names the paper and its number, never "registered"', () => {
    expect(registrationLine({ paper: 'GST', number: '36ABCPS1234F1Z5' })).toBe('Business registration: GST, 36ABCPS1234F1Z5')
    expect(registrationLine({ paper: 'SHOP_REGISTRATION' })).toBe('Shop registration: yes')
    expect(registrationLine({ paper: 'NOT_TOLD' })).toBe("Business registration: the salon hasn't told us yet")
  })
})
