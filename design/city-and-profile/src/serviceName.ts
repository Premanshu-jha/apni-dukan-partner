import { serviceName as today } from '../../../src/lib/serviceName'
import { language } from '../../../src/i18n'
import en from '../words/en.json'
import hi from '../words/hi.json'
import te from '../words/te.json'
/** The app's serviceName, plus this round's new names in the service list (add them to its CATALOG). */
const NEW: Record<string, 'browThreading' | 'massage60'> = { 'Eyebrow threading': 'browThreading', 'Body massage, 60 minutes': 'massage60' }
export const serviceName = (name: string): string => (NEW[name] ? (({ te, hi } as Record<string, { group: Record<string, string> }>)[language()] ?? en).group[NEW[name]] : today(name))
