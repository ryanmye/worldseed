// lane v8c: the same words, fewer of them (AI play-test #8: "what a player sees on a phone is 167 to 366 words"). What a card shows at once says each
// thing once: not what its badge, its button or the chest above already say, nor what nobody would doubt. The whole text stands under Details, unchanged.
// DOM-free. It never touches a chance, a sum that no badge shows, what an answer does to Authority, or a danger (short.test.ts).

/** Phrases as the cards' own files write them, and what is shown at once. (short.test.ts holds each to the file it comes from.) */
export const PHRASES: readonly (readonly [from: RegExp, to: string])[] = [
  // wars (warWords.ts, bargain.ts, steer.ts)
  [/The captains, who have counted both borders, give it about /g, 'About '],
  [/ that we lose more than we win(?=[;.])/g, ' that we lose more'],
  [/(, its (?:ally|overlord)(?: and our sworn ally since \d+)?, [^,]+, (?:may|will likely) come) to its aid\./g, '$1.'], // lane v8d
  // (lane v10b: of what an answer does, the whole war's figures, and the year's where it changes)
  [/ The next battle: [^.]*\.(?=.* In the end: )/, ''],
  [/ The year with \w+: (?:(?!, not )[^.])*\.(?=.* In the end: )/, ''],
  [/ In the end: more towns \d in 10, fewer \d, as without\./, ' In the end: the same as without.'],
  // (lane words10: with the reasons on it a card of a war was 356 words. What the year and the war become with a captain, hired men or a friend, in figures)
  [/ The year with \w+: about (\d) chances? in 10 that we take ([^;.]+) next year, not (\d)(?=.* In the end: )/, ' $2 falls next year: $1 in 10, not $3'],
  [/ If they do, in the end: more towns \d in 10, fewer \d, as without\./, ' It would not change the end.'],
  [/ (?:won|wons) so far\. From here, (.*about \d chances? in 10 that we end with more towns) still\./, ' won so far. From here, $1.'],
  [/^Our men are in [^.]+, and the bells were rung here for it\. (?=\S)/, ''],
  [/^The lords had someone else in mind\.$/, ''],
  [/( loses the army), and tells everyone why \w+ should not have\./, '$1.'],
  [/^The rest of what we might have taken stays theirs\.$/, 'We take no more.'], [/^What we have not taken, we will not have\.$/, 'We take no more.'],
  [/The lords will find the army a captain\./, 'The lords name a captain.'],
  [/^About (\d chances? in 10) each year, once the war is a year old, that /, 'From next year, about $1 a year that '],
  [/^A tenth of what our capital takes in, every year for (\d+) years/, 'A tenth of our capital’s takings for $1 years'],
  [/(, our sworn ally(?: since \d+)?), [^,]+, (?=has not come|stays out)/, '$1, '],
  [/^In \d+ (?:(?! our sworn ally |truce)[^.])+ declared war on (?:(?!truce)[^.])+\. (?=Its armies gather |It comes to the aid )/, ''], [/^Its armies gather /, 'Their armies gather '],
  [/ that ([^,.]+), ([^,.]*(?:\.\d)?[^,.]*), takes the field beside us this year\./, ' that they join us this year ($2).'],
  [/Behind the line the next town falls with /, 'The next town falls with '], [/, and the war wears us half as much\./, ', and we wear half as fast.'],
  [/^The oath runs both ways: when they are attacked their envoys will be at our door, and to refuse them is remembered\./, 'When they are attacked they will call on us, and a refusal is remembered.'],
  // (the rival: a thing made ready that leaves the town's chance where it was)
  [/ If (?:he|she|they) comes?, ([^,]+) holds with about \d chances? in 10, as it does today; and (.* less likely to come)/, ' $1 holds as it would today; but $2'],
  [/^Merchants home from ([^,.]+) say there is not a cart, a mule or a cook to be hired there: the army has them all\./, 'In $1 the army has hired every cart, mule and cook.'],
  [/^No terms, no (?:tribute|silver): what we hold at the end is ours(?:, theirs included)?\. (?=About \d|The wars? with |[^.]+ won so far\.)/, ''],
  [/; in the other (?:one|\d) neither side gains/g, ''],
  [/^War this year, on a day we choose and they do not: every town we take is a town of ours\./, 'War this year: every town we take is ours.'],
  [/^No terms, no tribute: what we hold at the end is ours, theirs included\. (?=About \d)/, ''],
  [/^No terms, no (?:tribute|silver): what we hold at the end is ours(?:, theirs included)?\./, 'What we hold at the end is ours.'],
  [/Each side keeps what it holds that day: towns we have lost stay lost\./, 'Towns we have lost stay lost.'],
  [/The war is not lost with one man: what the army takes from here is ours\./, 'What the army takes from here is ours.'],
  [/ that they take the silver and go home\./, ' that they go home.'],
  [/ that they sign this year(, and their friends with them)?, and swear to (\d+) years of truce\./, ' that they sign this year$1: $2 years of truce.'],
  [/(borrows at interest, without asking): we owe [\d.]+ years? of revenue already\./, '$1.'],
  [/(borrows at interest, without asking, up to a debt of [\d.]+ years? of revenue): we owe [\d.]+ already\./, '$1.'], // (merge v8: link version 8's limit)
  [/^The two houses joined without a battle; when one line fails/, 'When one line fails'],
  [/^The chance to strike goes by, and their court/, 'Their court'],
  // a free town (bargain.ts)
  [/ falls: [\d,]+ people, and their taxes, ours within the year\./, ' falls, and is ours.'],
  [/ signs: we wall it, they swear to us\./, ' signs, and swears to us.'],
  [/^No dead, nothing spent, and the levies at home if anyone else comes\./, 'No dead, and nothing spent.'],
  [/ pays us nothing, and stands open to whoever asks next\./, ' stands open to whoever asks next.'],
  // the rival (rival.ts)
  [/ is lost to us(?:, and [^;.]+ is the stronger for it)?; our own lords will call it weakness \(/, ' is lost, and our lords call it weakness ('],
  [/^It costs nothing today\. (?=(?:He|She|They) will remember it: expect)/, ''],
  [/^We do nothing, and find out\. /, ''],
  [/^Soldiers in the market, and walls to follow\. (?=.*about)/, ''],
  [/ has its own reasons to fear [^,.]+, and will say yes with /, ' will say yes with '],
  [/(about \d+ chances? in 10(?: a year)?, not \d+) chances? in 10/g, '$1'],
  [/^The captains give it (about \d+ chances? in 10): if ([^.;]+) falls it is ours and ([^.;]+) is finished; if not,/, '$1 that $2 falls and $3 is finished; if not,'],
  [/( has come for [^,.]+), which you would not give [^.]+ in \d+\./, '$1.'],
  [/^In \d+ (?:(?! our sworn ally )[^.])+ declared war on (?:(?!truce)[^.])+\. (?=.* has come for )/, ''],
  [/( will go home content); our capital is not what (?:he|she|they) came for\./, '$1.'],
  // the succession, the works (seatFormat.ts, bind.ts)
  [/ The lords ask whom the crown will name\./, ''],
  [/^[^.]+ now, and more every year it is building\./, 'More every year it is building.'],
  // the reign's ambition (ambition.ts)
  [/ \d+ towns? of this land answers? to someone else\./, ''],
  [/^Raise one great work: a temple, a library, a market hall or a monument to a victory, /, 'Raise one great work, '],
  [/^Keep one house on the throne for \d+ years\. /, ''],
  [/ When you die your heir takes up the crown, and this with it\./, ''],
  [/ Every card will show how far you have come\./, ''],
]
/** What a story's badge says already: that a present costs money. */
const MONEY: readonly (readonly [RegExp, string])[] = [
  [/^(?:The )?[Pp]resents(?: and posts)? cost money(?:\. |, but )/, ''], [/^The post and what goes with it cost money\. /, ''], [/^It comes out of the treasury, and it must be there\. /, ''], [/^It costs (?:nothing today|the treasury nothing this year)\. /, ''],
]
const Cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t)
const say = (t: string, rules: readonly (readonly [RegExp, string])[]): string => { let s = t; for (const [a, b] of rules) s = s.replace(a, b); return s === t ? t : Cap(s.trim()) }
/** A card's text, said shorter. */
export const shortly = (t: string): string => say(t, PHRASES)
export const storyShortly = (t: string): string => say(t, MONEY)

/** A price that is the badge's own sum and nothing more: "Half a year’s revenue in gold." under "−½ yr revenue". */
const SUM = /^(?:Lords swear for gifts: )?(?:(?:[Aa] quarter of a|[Hh]alf a|[Tt]hree quarters of a|[Aa]) year’s|[\d.]*[¼½¾]? ?years’) revenue(?: in gold| in gifts and lifted dues| in grain and silver)?\.$/
export const saidByBadge = (price: string, badge: string): boolean => SUM.test(price) && / yr revenue$/.test(badge)
/** The same at the start of a line that goes on: "A year and a half’s revenue, and he lets us be…". */
const LEAD = /^[^.,]*years?(?:’s?)?(?: and (?:a quarter|a half|three quarters)(?:’s?)?)? revenue, and (?=(?:he|she|they) lets? us be)/
export const afterBadge = (t: string, badge: string): string => (/ yr revenue$/.test(badge) ? Cap(t.replace(LEAD, '')) : t)

/** lane words10: what came of a network's last answer, without the answer, which was given on the card before. */
export const cameShortly = (t: string): string => { const m = /^You chose “[^”]*”: (.+)$/.exec(t); return m ? Cap(m[1]) : t }

/** The ambition's line on an option. */
export function goalShortly(t: string): string {
  return t.replace(/^If the town falls, that makes /, 'If it falls: ').replace(/^If it signs, it counts too: /, 'If it signs: ').replace(/^If they sign, that makes /, 'If they sign: ')
    .replace(/^Every town we take and hold counts: (.*) so far\.$/, 'Towns we take and hold count: $1.').replace(/^Towns taken in this war count too: (.*) so far\.$/, 'Towns taken count: $1.')
}
/** An option's odds: the line above the options says what they are the odds of. */
export const oddsShortly = (t: string): string => t.replace(/^Odds of 50 years unshaken: /, 'Unshaken: ').replace(/;.*\)$/, ')')
/** What moved the chest: the greatest, if it is a year's revenue or more ('' else); the rest is under Details. */
export function movedShortly(t: string): string { const x = t.split(', ')[0], n = /[+−]([\d.]+)$/.exec(x); return n && Number(n[1]) >= 1 ? x : '' }
/** The odds moved by less than three points since the last card, and no reason is given: under Details. */
export const smallMove = (x: { oddsText: string; oddsChange: string; oddsNote: string }): boolean => { const a = parseFloat(x.oddsText.replace(/^[<>]/, '')), b = /from [<>]?(\d+)%/.exec(x.oddsChange); return b !== null && !x.oddsNote && Math.abs(a - Number(b[1])) < 3 }
