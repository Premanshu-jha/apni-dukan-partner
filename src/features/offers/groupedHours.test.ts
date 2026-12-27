import { t } from '../../i18n'
import { groupedHours } from './groupedHours'

const day = (weekday: number, open = '10:00', close = '22:30') => ({ weekday, open, close })

describe('the opening hours on New offer', () => {
  it('groups equal days next to each other, with AM and PM', () => {
    expect(groupedHours(t, [1, 2, 3, 4, 5, 6].map((d) => day(d)))).toBe('Mon to Sat, 10\u00a0AM to 10:30\u00a0PM')
  })

  it('a closed day or different hours end a run', () => {
    expect(groupedHours(t, [day(1), day(2), day(4), day(5, '10:00', '18:00'), day(7, '09:00', '24:00')])).toBe(
      'Mon to Tue, 10\u00a0AM to 10:30\u00a0PM; Thu, 10\u00a0AM to 10:30\u00a0PM; Fri, 10\u00a0AM to 6\u00a0PM; Sun, 9\u00a0AM to midnight',
    )
  })
})
