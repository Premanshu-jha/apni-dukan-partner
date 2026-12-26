/** The invented salon, staff and customers in the pictures. No real salon, person or phone number. */
export type Lang = 'en' | 'hi' | 'te'
export const LANGS = (process.env.LANGS ?? 'en,hi,te').split(',') as Lang[]

export const SALON = { name: 'Sample Style Salon', addressLine: 'Shop 4, Main Road', area: 'Yapral', city: 'Hyderabad', pincode: '500087' }

/** Names as someone writing in that language would type them (in Hindi not रवि, which is also the app's short Sunday) */
export const NAMES: Record<Lang, Record<'owner' | 'ravi' | 'imran' | 'suresh' | 'anil' | 'farid' | 'kiran' | 'mahesh', string>> = {
  en: { owner: 'Mohan', ravi: 'Ravi', imran: 'Imran', suresh: 'Suresh', anil: 'Anil', farid: 'Farid', kiran: 'Kiran', mahesh: 'Mahesh' },
  hi: { owner: 'मोहन', ravi: 'राजेश', imran: 'इमरान', suresh: 'सुरेश', anil: 'अनिल', farid: 'फ़रीद', kiran: 'किरण', mahesh: 'महेश' },
  te: { owner: 'మోహన్', ravi: 'రవి', imran: 'ఇమ్రాన్', suresh: 'సురేష్', anil: 'అనిల్', farid: 'ఫరీద్', kiran: 'కిరణ్', mahesh: 'మహేష్' },
}

/** The mock's services made into ours: Haircut ₹200, Beard trim ₹100, Hair spa ₹600 */
export function sampleServices(list: Array<Record<string, unknown>>) {
  Object.assign(list[0], { name: 'Haircut', durationMinutes: 30, pricePaise: 20000 })
  Object.assign(list[1], { name: 'Beard trim', durationMinutes: 20, pricePaise: 10000 })
  Object.assign(list[2], { name: 'Hair spa', durationMinutes: 45, pricePaise: 60000, priceIsFrom: false, ...('icon' in list[2] ? { icon: 'HAIR_SPA' } : {}) })
}
