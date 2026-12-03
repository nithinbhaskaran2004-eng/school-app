import type { SchoolInfo } from '@schoolconnect/shared'

/** School identity used by the ID cards, help center and settings pages. */
export const SCHOOL: SchoolInfo = {
  name: 'Brightwood School',
  tagline: 'Every child, every day',
  address: '18 Cedar Avenue, Pune 411001',
  phone: '+91 20 4000 1234',
  email: 'office@brightwood.test',
  idValidUntil: '31 March 2027',
}

export const ACADEMIC_YEAR = '2026–27'

export function classLabel(name: string, section: string): string {
  return section ? `${name}-${section}` : name
}
