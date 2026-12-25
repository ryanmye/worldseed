// lane Z2: the short card (AI play-test #6: "cards average about 280 words; free towns, succession and 'Pay the lords' are answered in a
// second and still take a screen and a half"). What a card shows at once and what waits under Details. DOM-free. It only leaves out: nothing is
// rewritten, so a card's words must put the deciding thing (the chance, the sum) in their first sentence.
import { DecisionKind } from '../../../contract.ts'
import { isStoryKind } from '../stories.ts'
import { afterBadge, saidByBadge, shortly, storyShortly } from './short.ts' // lane v8c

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
/** lane v8c: which towns the enemy came for. */
const AIM = /any two towns of ours/
/**
 * lane v8d (AI play-test #9: a strike whose card showed the lords' obedience, and hid the odds of the war and the friends of the enemy): a chance or a
 * danger that bears on the answer never waits under Details, however many the text has: what the war wins and costs, who comes to the enemy's
 * aid and what they are together, a march beaten, what sends the enemy home, and a chance that this answer changes.
 */
const BEARS: readonly RegExp[] = [
  /^(?:For|Against) [^.:]+: /, / falls next year: \d in 10, not \d/, / won so far\.$/, /^(?:It had fallen to them|We had taken it|We had held it) (?:in|since|earlier)/, / our sworn ally(?: since \d+)?(?:, .*(?:stands with us|has not come|two wars of its own|no border with them|bound to them too))?\.$/, // (lane words10: why the chances are what they are; where our ally is)
  /we win more towns than we lose|we lose more\b/, /\d that we end with (?:more|fewer)|chances? in 10 that we end with/, /^(?:If they do, i|I)n the end: /, / may use the moment and attack us too/, /chances? in 10 that [^.]* falls next year\.$/, // (lane v10b: the last two lines)
   /^[^.]+, its (?:ally|overlord)(?: and our sworn ally since \d+)?, /, /^Together they would be /, /^But its whole army is /, GRAVE, /could be lost/, /^Beaten, /, /loses Authority \d/, /chances? in \d+ that they go home/, /^With its word, /, /chances? in \d+[^.]*, not (?:less than )?\d/,
]
/** lane v9a: what puts the realm in danger already, on a card of quiet years (tidings.ts troubleWords). */
const DANGER = /^(?:We are at war, with little|The lords have sworn a league against|The crown is in debt already|The quarrel at court is not over|The chest is nearly empty|The lords obey when it suits)/
/** As many whole sentences from the start as `most` words hold, one at least, and the first that tells a chance if none of them does; the rest is held back. */
/** (`alone`: a chance too long to stand beside the first sentence stands by itself.) */
export function cut(t: string, most: number, alone = false): Cut {
  const xs = sentences(t)
  const odds = xs.findIndex((x) => CHANCE.test(x)), auth = xs.findIndex((x) => AUTHORITY.test(x)), dire = xs.findIndex((x) => GRAVE.test(x)), lent = xs.findIndex((x) => CREDIT.test(x)), aim = xs.findIndex((x) => AIM.test(x)), risk = xs.findIndex((x) => DANGER.test(x)), kept = (i: number) => BEARS.some((r) => r.test(xs[i])) || i === odds || i === auth || i === dire || i === lent || i === aim || i === risk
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
/** lane v8c: the text said shorter (throne/short.ts), then cut; the whole of it under Details. */
function brief(t: string, said: string, most: number, alone = false): Cut {
  const c = cut(said, most - (wordsOf(t) - wordsOf(said)), alone) // (what is said shorter makes no room for more)
  return said === t ? c : { now: c.now, more: c.more || t, all: t }
}
/** lane v8c: a rival's chance to march stands on the answer that waits for it: once is enough. */
const FRIEND = /^[^.]+, its (?:ally|overlord)(?: and our sworn ally since \d+)?, /, HOLDS = /\d+ chances? in \d+ (?:of holding|that [^,.]+ holds)/, THEY = /^They are [^.]*(?:\d× )?(?:our strength|as we are)/
const MARCH = /\d+ chances? in \d+ that [^,.;]+ (?:march|marches|rises)/
export function briefOf(kind: number, situation: string, options: readonly { win: string; price: string; note: string; badge?: string; court?: boolean }[]): Brief {
  const whole = (t: string, said = t): Cut => ({ now: said, more: said === t ? '' : t, all: t })
  const story = isStoryKind(kind), told = story || kind === DecisionKind.Ambition
  let S = story ? whole(situation) : told ? whole(situation, shortly(situation)) : brief(situation, shortly(situation), SITUATION)
  if (kind === DecisionKind.Rival && options.some((o) => o.court && MARCH.test(o.note))) { const xs = sentences(S.now), kept = xs.filter((x, i) => i === 0 || !MARCH.test(x)); if (kept.length < xs.length) S = { now: kept.join(' '), more: situation, all: situation } }
  const O = options.map((o) => {
    const badge = o.badge ?? ''
    return {
      win: brief(o.win, shortly(o.win), SIDE), price: saidByBadge(o.price, badge) ? { now: '', more: o.price, all: o.price } : pay(brief(o.price, shortly(o.price), SIDE), badge),
      note: story ? whole(o.note, storyShortly(o.note)) : told ? whole(o.note, shortly(o.note)) : brief(o.note, afterBadge(shortly(o.note), badge), NOTE, true),
    }
  })
  // lane v8d: what no answer tells of a war stands in the situation: the enemy's friends, its strength where no odds are given, the chance that the town holds as it is
  if (!told) {
    const said = O.flatMap((o) => [o.win.now, o.price.now, o.note.now]).join(' '), xs = sentences(shortly(situation)), now = sentences(S.now)
    const kept = xs.filter((x) => (FRIEND.test(x) ? !said.includes(x) : now.includes(x)) || (THEY.test(x) && !/chances? in \d+ that we (?:win|lose) more/.test(said)) || (HOLDS.test(x) && !/ holds with about [^.]*(?:, not \d|as it does)/.test(said)))
    if (kept.length !== now.length) S = { now: kept.join(' '), more: situation, all: situation }
  }
  return { situation: S, options: O, whole: told, more: S.more !== '' || O.some((o) => o.win.more !== '' || o.price.more !== '' || o.note.more !== '') }
}
/** lane v8c: a price of several sentences whose first is the badge's own sum: what is left of it. */
function pay(c: Cut, badge: string): Cut {
  const works = /^−(.+) yrs? revenue$/.exec(badge), again = works ? `${works[1]} years’ revenue now, ` : '' // (merge v9: a great work's first bill is its badge; the yearly one stays)
  if (again && c.now.startsWith(again)) return { now: c.now.slice(again.length).replace(/^(?:and )?/, 'Then '), more: c.more || c.all, all: c.all }
  const xs = sentences(c.now)
  if (!xs.length || !saidByBadge(xs[0], badge)) return c
  return { now: xs.slice(1).filter((x) => !/^The (?:treasury|chest) holds /.test(x)).join(' '), more: c.more || c.all, all: c.all }
}
