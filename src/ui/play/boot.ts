// daily=<date> (a shared result's link): the start page with that day's throne on it. Read, and taken out of the address, before main.ts reads
// its parameters (this module is imported first).
import { isDate } from '../../scenario/scenarios.ts'

const u = new URL(window.location.href), d = u.searchParams.get('daily')
/** The day a link asks for, or null. */
export const linkedDay: string | null = d && isDate(d) ? d : null
if (d !== null) {
  u.search = ''
  window.history.replaceState(null, '', u)
}
