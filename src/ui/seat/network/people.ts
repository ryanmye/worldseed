// network (lane sn0): the people of a Network seat in words: their names (the world's own where the record has them, else made of the realm's names once and
// for good), what they want, where they are weak, and what is said of them. DOM-free.
import { NetMood, NetWantKind as Want, NetWeakKind as Weak } from '../../../contract.ts'
import type { History, NetPerson } from '../../../contract.ts'
import { hash, heirName, syllables } from '../throne/heirs.ts'

export const OFFICE_WORD: readonly string[] = ['judge', 'spymaster', 'treasurer', 'chancellor', 'marshal', 'informer']
/** Made names that read as words. */
const WORDS: ReadonlySet<string> = new Set(['one', 'raise', 'rare', 'dare', 'care', 'bare', 'ware', 'are', 'the', 'done', 'gone', 'tone', 'bone', 'none', 'name', 'same', 'some', 'come', 'wise', 'rise', 'rose', 'nose', 'said', 'man', 'men', 'her', 'his', 'she', 'our', 'out', 'was', 'were', 'wane', 'sane', 'mine', 'wine', 'line', 'fine', 'nine', 'tide', 'side', 'made', 'take', 'make', 'sake', 'here', 'there', 'where', 'time', 'like', 'war', 'king', 'they', 'them', 'who', 'you', 'not', 'and', 'for', 'but', 'all', 'any', 'her', 'has', 'had', 'day', 'way', 'may', 'say', 'pay', 'sir', 'son', 'ten', 'two', 'six', 'sun', 'ran', 'run', 'tin', 'ear', 'rat', 'pig', 'hen'])
const cache = new WeakMap<History, Map<number, string>>()

export const personOf = (h: History, id: number): NetPerson | null => h.seat?.network?.people[id] ?? null
export const ageOf = (x: NetPerson, year: number): number => year - x.born

/** The person's name: the same at every pause (only what was on record when they were first known goes into it). */
export function personName(h: History, x: NetPerson): string {
  if (x.source === 1) { const n = h.commanders?.name[x.ref]; if (n) return n }
  if (x.source === 2 || x.source === 3) return heirName(h, x.ref, x.born, x.female)
  let m = cache.get(h)
  if (!m) cache.set(h, (m = new Map()))
  const got = m.get(x.id)
  if (got) return got
  const known = (h.rulers ?? []).filter((r) => r.acceded <= x.known)
  const near = known.filter((r) => r.polity === (x.home ?? x.polity) && r.female === x.female), alike = known.filter((r) => r.female === x.female)
  const pool = (near.length >= 5 ? near : alike.length >= 3 ? alike : known).map((r) => r.name)
  const taken = new Set([...known.map((r) => r.name.toLowerCase()), ...(h.seat?.network?.people ?? []).filter((y) => y.id < x.id && y.source === 0).map((y) => personName(h, y).toLowerCase())])
  // (those at the same court at the same time do not start alike where the realm's names allow it: not the same letter, or at least not the same two)
  const court = (h.seat?.network?.people ?? []).filter((y) => y.id < x.id && (y.home ?? y.polity) === (x.home ?? x.polity) && x.known - y.known <= 30).map((y) => personName(h, y).toLowerCase())
  const alikeTo = (w: string, n: number): boolean => court.some((y) => y.slice(0, n) === w.slice(0, n))
  let name = ''
  if (pool.length > 0) for (let t = 0; t < 180 && !name; t++) {
    const k = hash(x.id + 31, x.known, (x.female ? 1 : 0) + t * 2)
    const a = syllables(pool[k % pool.length]), b = syllables(pool[(k >>> 8) % pool.length])
    const first = a[t < 60 ? 0 : (k >>> 20) % a.length], w = first + ((k >>> 16) % 4 === 0 && b.length > 2 ? b[1] : '') + b[b.length - 1]
    if (first !== b[b.length - 1] && !WORDS.has(w) && !(t < 100 && alikeTo(w, 1)) && !(t < 150 && alikeTo(w, 2)) && w.length >= 3 && w.length <= 9 && !taken.has(w)) name = w.charAt(0).toUpperCase() + w.slice(1)
  }
  if (!name) name = `${(x.female ? ['Ara', 'Mira', 'Sela', 'Oda'] : ['Osu', 'Tem', 'Varo', 'Lin'])[x.id % 4]}${['', 'n', 'l', 'th'][(x.id >> 2) % 4]}`
  m.set(x.id, name)
  return name
}
/** "Nara, judge of Kubeta" is said elsewhere; here "Nara, 41". */
export const nameAge = (h: History, x: NetPerson, year: number): string => `${personName(h, x)}, ${ageOf(x, year)}`

export const WANTS: readonly string[] = ['wants coin, and says so', 'wants a higher place than this one', 'wants to be safe', 'has a quarrel with the throne', 'wants only to be left in peace']
export const WANTS_SHORT: readonly string[] = ['wants coin', 'wants to rise', 'wants safety', 'hates the throne', 'wants peace and quiet']
export const WEAK: readonly string[] = ['plays, and loses', 'talks too much after the second cup', 'never forgets a slight', 'has a family to think of', 'has poor nerves', 'has no weakness we could find']
export const WEAK_SHORT: readonly string[] = ['gambles', 'talks', 'is proud', 'has a family', 'is nervous', 'has no weakness known']

/** Where they come from, for those the world's record knows. */
export function originWords(h: History, x: NetPerson): string {
  if (x.source === 1) { const C = h.commanders; const w = C ? C.wins[x.ref] : 0; return `a general of the realm${w > 0 ? ` with ${w} ${w === 1 ? 'victory' : 'victories'}` : ''}` }
  if (x.source === 2) return `of the ruling House ${h.dynasties?.[x.ref]?.name ?? ''}`.trim()
  if (x.source === 3) return `the last of House ${h.dynasties?.[x.ref]?.name ?? ''}, which held this throne once`
  return ''
}
/** One sentence about them. */
export function portraitWords(h: History, x: NetPerson, year: number): string {
  const o = originWords(h, x)
  return `${personName(h, x)}, ${ageOf(x, year)}${o ? `, ${o}` : ''}, ${WANTS[x.want]}, and ${WEAK[x.weak]}`
}
export const loyalWords = (x: NetPerson): string => (x.saved >= 0 && x.loyal >= 0.7 ? 'ours for life' : x.loyal >= 0.8 ? 'ours' : x.loyal >= 0.55 ? 'steady' : x.loyal >= 0.35 ? 'cool' : 'close to leaving')
/** Their state in a word or two, for the panel ('' nothing to say). */
export const moodWords = (x: NetPerson): string => (x.mood === NetMood.Taken ? 'taken' : x.mood === NetMood.Away ? 'away' : x.mood === NetMood.Afraid ? 'afraid' : x.mood === NetMood.Wants ? 'wants more' : x.loyal < 0.35 ? 'cool' : '')
export { Want, Weak }
