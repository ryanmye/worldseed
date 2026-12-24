// lane Z2: the short card (AI play-test #6: "cards average about 280 words; free towns, succession and 'Pay the lords' are answered in a
// second and still take a screen and a half"). What a card shows at once and what waits under Details. DOM-free. It only leaves out: nothing is
// rewritten, so a card's words must put the deciding thing (the chance, the sum) in their first sentence.
import { DecisionKind } from '../../../contract.ts'
import { isStoryKind } from '../stories.ts'

/** The sentences of a text ("St. " and initials do not occur in ours; a closing quote goes with its sentence). */
export function sentences(t: string): string[] { return (t.match(/[^.!?]+(?:[.!?](?!\s|$|”|’\s)[^.!?]*)*[.!?]*[”’]?\s*/g) ?? []).map((x) => x.trim()).filter(Boolean) }
export const wordsOf = (t: string): number => (t ? t.split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length : 0)

/** What is shown at once, what is held back ('' nothing), and the whole text in its order. */
export interface Cut { now: string; more: string; all: string }
const CHANCE = /\d+ chances? in \d+/
/** What an answer does to Authority, in figures: a price that decides (merge v7, AI play-test: "Give up Moloshemur: The quarrel ends today.", its Authority −12 under Details). */
const AUTHORITY = /Authority [−+]\d+/
/** Why a war is a grave one: our own capital, or the realm (merge v7, AI play-test: "9 chances in 10 that we come out ahead", "Risk: grave", and no reason). */
const GRAVE = /end of the realm|our capital\b/
/** lane v8b: a war that is about to be fought on credit (AI play-test #8: 2.8 years of revenue borrowed, and no option had said so). */
const CREDIT = /the court borrows/
/** As many whole sentences from the start as `most` words hold, one at least, and the first that tells a chance if none of them does; the rest is held back. */
/** (`alone`: a chance too long to stand beside the first sentence stands by itself.) */
export function cut(t: string, most: number, alone = false): Cut {
  const xs = sentences(t)
  const odds = xs.findIndex((x) => CHANCE.test(x)), auth = xs.findIndex((x) => AUTHORITY.test(x)), dire = xs.findIndex((x) => GRAVE.test(x)), lent = xs.findIndex((x) => CREDIT.test(x)), kept = (i: number) => i === odds || i === auth || i === dire || i === lent
  if (alone && odds > 0 && wordsOf(xs[0]) + wordsOf(xs[odds]) > most) return { now: xs.filter((_, i) => kept(i)).join(' '), more: xs.filter((_, i) => !kept(i)).join(' '), all: t }
  if (odds > 0) most -= wordsOf(xs[odds])
  let n = 1, w = wordsOf(xs[0] ?? '')
  while (n < xs.length && w + wordsOf(xs[n]) <= most) { w += wordsOf(xs[n]); n++ }
  const now = xs.filter((_, i) => i < n || kept(i)), more = xs.filter((_, i) => i >= n && !kept(i))
  return { now: now.join(' '), more: more.join(' '), all: t }
}

/** Words shown at once: the situation; an option's gain and price each; an option told in one text. A story is told whole, and so is the first card of a reign. */
const SITUATION = 24, SIDE = 10, NOTE = 22
export interface Brief { situation: Cut; options: { win: Cut; price: Cut; note: Cut }[]; /** Something is held back; the card is told whole. */ more: boolean; whole: boolean }
export function briefOf(kind: number, situation: string, options: readonly { win: string; price: string; note: string }[]): Brief {
  const whole = (t: string): Cut => ({ now: t, more: '', all: t })
  const told = isStoryKind(kind) || kind === DecisionKind.Ambition
  const S = told ? whole(situation) : cut(situation, SITUATION)
  const O = options.map((o) => ({ win: cut(o.win, SIDE), price: cut(o.price, SIDE), note: told ? whole(o.note) : cut(o.note, NOTE, true) }))
  return { situation: S, options: O, whole: told, more: S.more !== '' || O.some((o) => o.win.more !== '' || o.price.more !== '' || o.note.more !== '') }
}
