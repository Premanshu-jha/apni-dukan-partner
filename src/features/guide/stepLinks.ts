import { MY_QR } from '../share/link'
import type { Step } from './setupSteps'

/** Where a step's row goes (the exact barber still missing his services or hours). Null: done on the card itself. */
export function stepLink(s: Step): string | null {
  switch (s.id) {
    case 'services':
      return '/setup/services'
    case 'barbers':
      return '/setup/staff'
    case 'barberSetup':
    case 'allBarbers':
      return s.barber ? `/setup/staff/${s.barber.id}` : '/setup/staff'
    case 'hours':
      return '/setup/hours'
    case 'notifications':
      return null
    case 'page':
      return '/setup/page'
    case 'team':
      return '/setup/staff'
    case 'share':
      return MY_QR
    case 'offer':
      return '/salon/offers/new'
  }
}
