import { face, room, store, work, type WorkKind } from './art'
import type { Appointment, BarberColumn, ServiceItem, Shop } from '../../../src/api/types'
/** The same made-up salon as in the customer app's drawings. No real salon, person or number. */
export const front = store({ sign: 'SREE STYLE', wall: '#a84c38', trim: '#e0b15a' })
export const inside = [room({ wall: '#7a4a3c', floor: '#c99a6b', seat: '#b8433a' }), room({ wall: '#3b5a63', floor: '#b9a68e', seat: '#e0b15a', round: true }), room({ wall: '#6a5570', floor: '#c4a9a0', seat: '#d8779a' })]
export const PHONE = '9848012345', PHONE_TEXT = '+91 98480 12345'
export const SHOP: Shop = {
  id: 'shop1', shopCode: 48213, linkCode: 'SREE24', name: 'Sree Style Salon', ownerName: 'Anitha Rao', addressLine: 'Shop 4, Main Road', area: 'Yapral', city: 'Hyderabad', pincode: '500087',
  latitude: 17.503, longitude: 78.541, gstin: null, udyamNumber: null, status: 'APPROVED', statusReason: null, statusReasonCodes: [], type: 'SALON', myRole: 'OWNER', ownerPhotoFileId: 'f1', shopPhotoFileId: 'f2', shopVideoFileId: 'f3',
  category: 'UNISEX_SALON', staffCount: 'FIVE_PLUS', level: null, version: 3, createdAt: '2026-11-20T06:00:00Z', updatedAt: '2026-12-26T04:42:00Z',
} as unknown as Shop
const s = (id: string, name: string, min: number, paise: number, from = false) => ({ id, name, durationMinutes: min, pricePaise: paise, priceIsFrom: from, active: true, sortOrder: 0, returnAfterDays: 21, version: 0, icon: null }) as unknown as ServiceItem
export const SERVICES = [s('v1', 'Haircut', 30, 25000), s('v2', 'Beard trim', 20, 15000), s('v3', 'Facial', 45, 90000), s('v4', 'Eyebrow threading', 15, 5000), s('v5', 'Hair colour', 90, 120000, true), s('v6', 'Head massage', 20, 20000)]
export const MANY = [...SERVICES, s('v7', 'Hair spa', 45, 80000), s('v8', 'Waxing', 40, 40000), s('v9', 'Manicure', 30, 35000), s('v10', 'Pedicure', 40, 45000), s('v11', 'Mehendi', 60, 50000, true), s('v12', 'Bridal make-up', 180, 1200000, true), s('v13', 'Hair straightening', 120, 350000, true), s('v14', 'Face clean-up', 30, 60000), s('v15', 'Clean shave', 20, 10000)]
export interface Person { id: string; name: string; photo: string | null; woman?: boolean }
export const PEOPLE: Person[] = [
  { id: 'lakshmi', name: 'Lakshmi', woman: true, photo: face({ woman: true, style: 'bun', top: '#a3273f', bg: '#f0c9a8', bindi: true }) },
  { id: 'fatima', name: 'Fatima', woman: true, photo: face({ woman: true, style: 'long', skin: '#c98d63', top: '#2f6f6a', bg: '#e3c3d6' }) },
  { id: 'ravi', name: 'Ravi', photo: face({ style: 'side', beard: true, top: '#27365f', bg: '#bcd3e6' }) },
  { id: 'suresh', name: 'Suresh', photo: face({ style: 'short', skin: '#8f5a3a', top: '#7a5a2a', bg: '#d8dfb8' }) },
  { id: 'anil', name: 'Anil', photo: null },
]
export const OWNER_FACE = face({ woman: true, style: 'bun', skin: '#b97a50', top: '#6d4a8e', bg: '#f1d79e', bindi: true })
const w: [WorkKind, string, string][] = [['bob', 'Haircut', '#5f7a62'], ['bun', 'Bridal make-up', '#8a4a3c'], ['long', 'Hair colour', '#6d4a5e'], ['mehendi', 'Mehendi', '#3f6a66'], ['braid', 'Bridal make-up', '#5a5f8a'], ['curls', 'Hair spa', '#7a6a45'], ['nails', 'Manicure', '#46607c'], ['long', 'Hair straightening', '#80604c'], ['bob', 'Haircut', '#7a5040'], ['bun', 'Hair spa', '#486f58'], ['bob', 'Hair colour', '#6a557a'], ['curls', 'Haircut', '#4d6a80']]
export const WORK = w.map(([k, service, bg], i) => ({ id: `w${i}`, service, url: work(k, bg) }))
const at = (hhmm: string) => new Date(`2026-12-26T${hhmm}:00+05:30`)
export const booking = (id: string, over: { at: string; who: string; staff: string; services?: string[]; status?: string; asked?: string | null; no?: string; kind?: string }): Appointment => {
  const list = SERVICES.filter((x) => (over.services ?? ['v1']).includes(x.id)), start = at(over.at)
  return {
    id, kind: over.kind ?? 'BOOKING', blockType: null, staffId: over.staff, status: over.status ?? 'CONFIRMED', startsAt: start.toISOString(), endsAt: new Date(start.getTime() + list.reduce((n, x) => n + x.durationMinutes, 0) * 60_000).toISOString(),
    startedAt: over.status === 'IN_SERVICE' ? start.toISOString() : null, startedWithCode: true, services: list.map((x) => ({ serviceId: x.id, name: x.name, durationMinutes: x.durationMinutes, pricePaise: x.pricePaise, priceIsFrom: x.priceIsFrom, listPricePaise: null, pricedAs: 'LIST', offerPrice: null })),
    bookingNo: over.kind === 'WALK_IN' ? null : (over.no ?? 'K7M2QX'), customerName: over.kind === 'WALK_IN' ? null : over.who, guestName: over.kind === 'WALK_IN' ? over.who : null, customerPhone: '9811122233', cancelReason: null, closureId: null, notStarted: false,
    noShowFrom: new Date(start.getTime() + 600_000).toISOString(), addedByMe: false, requestedStaffId: over.asked ?? null, requestedStaffName: over.asked ? PEOPLE.find((p) => p.id === over.asked)!.name : null,
  } as unknown as Appointment
}
export const DAY = [
  booking('a1', { at: '16:15', who: 'Deepa', staff: 'lakshmi', services: ['v3'], status: 'IN_SERVICE', no: 'K7M2QA' }),
  booking('a2', { at: '17:00', who: 'Kiran', staff: 'ravi', services: ['v1', 'v2'] }),
  booking('a3', { at: '17:15', who: 'Meena', staff: 'lakshmi', services: ['v4'], no: 'P4T8RW' }),
  booking('a4', { at: '18:00', who: 'Mahesh', staff: 'suresh', services: ['v5'], no: 'H2N6LD' }),
]
export const COLUMNS: BarberColumn[] = ['lakshmi', 'ravi', 'suresh'].map((id) => ({ staffId: id, name: PEOPLE.find((p) => p.id === id)!.name, hours: [{ start: '09:00', end: '21:00' }], appointments: DAY.filter((a) => a.staffId === id) }))
