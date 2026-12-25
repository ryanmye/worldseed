# Fun-harness personas

Version: 26 (src/bots/personas.ts PERSONA_VERSION). The scripted bots (headless and UI) run the policies in personas.ts.
The LLM play-tester gets the prompt text below. Both read only what the seat UI shows (docs/PLAYER_PRIMER.md): the
decision screen, the Authority meter, the chronicle and the map, plus their own memory of earlier cards.

Rules for changing this file:
- Bump the version together with personas.ts and add a changelog line.
- Never change a persona and the game in one commit. docs/bots/metrics-vN.json snapshots tell bot changes apart from game
  changes.
- A new DecisionKind or SeatOptionKey fails src/bots/coverage.test.ts until every persona has a stance on it.

Changelog:
- v1 (2026-11-27): the five personas. Every persona declares every ambition (`amb=0.1.2.3.4.5`; judged only), so each run
  reports which ambitions were met. Greedy lists its target first.
- v2 (2026-11-27, lane/n1): stances on the merged systems' option keys (Send relief, Recall the general, Join the war,
  Avenge it, Call the bluff, Offer terms, Reward the army) and the eleven new card kinds. Aggressive takes Call the bluff,
  Avenge it and Join the war; cautious takes them by the risk table as before (Send relief, Offer terms lowest).
- v3 (2026-11-27, lane/n3, after LLM play-test #1; written as v2 in the lane, folded onto n1's v2 at the merge): aggressive reports "no lever for N cards" after 5 cards in a row with
  nothing warlike (NO_LEVER_AFTER); the shared setup is done after the first card or with `play=0`; "Crush it" is now
  "Garrison the town" (a real order, primer v6). Greedy's first ambition now also drives a card's cadence (Unify: the
  "neighbour is weak" card every 10 years), so `greedy:1` is the Unify player the others are not.
- v4 (2026-11-28, lane/n3b, primer v7): stances on the looming Overlord card's keys: every goal but Faith and Union
  avoids Keep paying (the realm's end) and Endure, Unify and aggressive take Defy, with an ally; cautious takes it by the
  risk table (0.5, below Defy's 0.9 and Keep paying's 0.95). Greedy Unify now placates a town that rose (Placate 2, as its
  new hint says: towns lost to risings undo the towns won in war).
- v5 (2026-11-28, lane/n4d, primer v8): Follow the story, turned on while seated, follows the seat's own realm (lane N4d
  follow a realm); every persona keeps it so (never presses the realm chip's × or `Esc` while following, so the story stays
  on its realm), and the UI driver logs the realm followed (`__worldseedStory.realm()`). Judged as before.
- v6 (2026-11-28, lane/n3c, primer v10; written as v5 in the lane, renumbered at the merge after n4d's v5): stances on the patronage card (A full treasury: Commission a monument / Retrench).
  Greedy Monument commissions and pays the masons when they ask for more (the same key, 5: the ambition's own lever) and
  keeps the peace while it rises (its old stances); every
  other goal keeps the coin (Endure, Unify, Faith, Union -1; Riches -2) and aggressive retrenches (-2: the war chest is not
  for masons); cautious retrenches by the risk table (Retrench 0.3 below Commission 0.45). The harness reports why a
  greedy Monument run did not reach its ambition (no card, commissioned but stopped and why, or still building).
- v7 (2026-11-28, lane/n3d, after LLM play-test #2; written as v5 in the lane, renumbered at the merge after n4d's v5 and n3c's v6; primer v11): greedy reports "no lever for N cards" as aggressive does
  (after NO_LEVER_AFTER cards in a row with nothing for its ambition; the play-tester's Unify reign had none in 127 years);
  greedy Endure seeks allies against a stronger neighbour (Seek an ally 2, was 1) and pays a war chest with taxes, not
  debt (Raise taxes 1, Borrow -1); every persona picks its ambition **before the first card** (the picker restarts the
  reign). The new cards of primer v11 (A new house seizes the throne, Fallen in battle, A town breaks away) use existing
  option keys, so every persona already has a stance on them (Endure sues for peace after its king falls; Unify fights on).
- v8 (2026-12-07, lane/r4, after LLM play-test #3; primer v12): no policy change (the stance tables are as v7). The
  masons' ask is now its own card, "The masons ask for more: <town>", with the same keys (Pay the masons is Commission's
  key; greedy Monument pays as before). Fortify the capital and Garrison the town are no longer offered where they would do
  nothing, so aggressive's revolt answer falls back to its next stance when the town is too small (it no longer "garrisons"
  a hamlet). Shared setup and prompts: `Esc` while following a realm leaves the realm (close Why with its × or `R`); after
  closing a replay or a panel, start playback with the timeline's play button, not `Space`; the history extends itself near
  its end (not a stall); vassalage can come with no card (read the chronicle with Only <realm>; lane R1, v9: it now comes as a card); greedy Monument reads the
  "Odds the work is finished" line's years left and yearly risk; every persona reads each reign summary in full (all
  decisions, an outcome for each).
- v9 (2026-12-07, lane/r3, primer v13; written as v8 in the lane, renumbered at the merge after r4's v8; the v8 notes on `Esc` and `Space` are superseded): no stance changes. The keys the drivers use changed meaning: `Esc` closes only the
  topmost thing (a popup, the Why panel, a replay, a selected town) and leaves a followed realm only once nothing else is
  open, so a persona may press `Esc` to dismiss a popup while following its realm (it still never presses it with nothing
  open, nor the chip's ×); `Space` always plays or pauses, even with a button or a chronicle row focused (the "Space twice
  if playback stalls" rule stands).
- v10 (2026-12-07, lane/r1, after LLM play-test #3; written as v8 in the lane, renumbered at the merge after r4's v8 and r3's v9; primer v14): no stance changes. The new cards of primer v13 (We bow to an
  overlord, Tribute to a stronger realm, The throne is seized, Provinces rise, To be taken whole) and the truthful plain
  Overlord card use existing option keys (Pay, Defy, Defy with an ally, Keep paying, Placate, Purge, Endure, Strike, Fortify,
  Seek an ally, Ignore), so every persona judges them by its tables: before a great neighbour that would take the realm
  whole, aggressive and Unify strike first, Endure, Riches and Monument fortify or seek an ally, cautious fortifies (the least
  risky), and a deferral leaves it to the court, which bows (Keep paying / Endure: the realm is absorbed). Labels now name the
  ally ("Defy, with X as an ally") and the enemy ("Join the war on X", "Strike at X"): aggressive's no-lever count still reads
  them as warlike (they begin with Defy / Strike). The harness reports the share of the seat's big losses (vassalage,
  usurpation, breakaway, absorption) a card told of before or when they happened (src/bots/losses.ts: bigLossesSeen / bigLosses).
- v11 (2026-12-07, lane/r5 battle mechanics; written as v8 in the lane, renumbered at the merges after r4 v8, r3 v9, r1 v10; primer v16): the Recall card (A general too victorious): aggressive and Unify let him finish (Recall him -2/-3, Let him finish +3), Endure recalls him (+2/-2), Riches and Monument lean to the recall (+1: the war ends sooner); Faith and Union are indifferent.
- v12 (2026-12-24, round 4, lanes w1 and w3; primer v17). Endings (w3): no stance changes and no new option keys. The cards now carry how each war
  ended (CardModel.warEnds: won or lost, the towns by name, the choice behind it): the scripted personas do not weigh it, and
  a choice it names counts as a visible consequence (metrics.ts). LLM personas: aggressive and Unify report, for every war
  they struck, what the end report said was won or lost and whether it named their own choice, and count a Strike that ends
  with the seat lost as a trap; Endure checks that a lost war's towns match the map. "Seek an ally" reads "Seek an alliance
  with X" on **A common enemy** (the same option key).
  War honesty (w1, after LLM play-test #4): a free town on our border (March on the town):
    aggressive +3.5 (a lesser prize than a realm), Unify +4, Endure and Riches -1, Monument -2. Every greedy persona reads a
    war option's risk word: a war the card calls **grave** ("could be the end of the realm") is no lever for its ambition, and
    it declines unless every other road is worse. Aggressive still takes it (it measures the trap). Aggressive's no-lever count reads "March on" as
    warlike. The harness reports what came of the wars chosen on cards (src/bots/strikes.ts): won / lost / drawn, the seat lost
    within 5 years of a Strike, and of those the ones the card had not warned of.
- v13 (2026-12-24, lane/ts0, primer v18): stances on the throne stories' keys (SeatOptionKey 40-53) and their six card
  kinds. Aggressive takes the power back, breaks and marches; Endure keeps the means in hand, buys and settles the
  succession; Union binds by marriage; cautious goes by the stories' risk table (Divide the power and Let it be lowest).
  How each story should be played, below (written by `scripts/story-primer.ts --write`).
- v14 (2026-12-24, merge of the throne stories; primer v19, link version 5): every built story is in play; how each persona plays each is
  listed under "Throne stories" below, written from the stories' own files. Greedy Riches now gives a story's power away (Give the
  power whole 2): it costs no coin. Greedy weighs the Authority an option says it costs (twenty points are one step of a stance).
- v15 (2026-12-24, lanes Y2 and Y3; primer v21, link version 6): the Ambition and Rival cards. **What will this reign be for?**: cautious takes A house that lasts, aggressive
  Lord of the whole land, greedy its own ambition (any when it is not offered), random any. **Your rival**: aggressive burns, strikes and refuses, never pays or yields;
  cautious takes the least risky (a marriage, else buys them off; walls, then levies, when an army gathers); greedy Endure pays, Unify and Riches never yield a town. A human-like player reports: whether
  the rival's cause and deeds read true, whether each war on them was foreseen by a card, and what ended the quarrel.
  Harness: with link version 6 pass no `amb=` list, so that the card is asked (`ambitionsMet` then judges only what was chosen). New metrics worth keeping: wars declared on the seat per century, rivalries by ending, seats lost within five years of a rival's war.
  Choices (Y3): Offer a charter (a free town, the key Grant): aggressive 1, Riches 3. Gold that the card itself says buys no safety today ("No coup is
  near, so it buys nothing there") is no lever for an ambition, and the cautious keep it. LLM personas read **Gain** and **Price**, not only the
  risk word. Cautious: pay when a coup or a rising is named with a figure; otherwise keep the coin. Aggressive: a march before a
  charter. Riches: a charter before a march, a dowry before a war.
- v16 to v18 (2026-12-24, lane/sn0, written as v15 to v18 in the lane; primer v22): the shadow network (a Network seat): stances on SeatOptionKey 60-106 and its thirteen
  cards. Aggressive saves for a ruler's removal once the purse gains 5 marks a year, holds frightened people to it, cuts loose those who are taken
  and leads captured realms to war. `greedy:1` (Unify) plays for **control**: looks over a court when the purse can pay (5 marks a year or more), takes
  the official likeliest to say yes, empties a watched house, gets its people out, stands behind new rulers, names heirs. `greedy:0` (Endure)
  stays unseen; `greedy:3` (Riches) opens houses, sells word, raises levies and takes spoils. Cautious takes the safest step forward while nobody is
  looking and exposure is under 30, else the least risk. Bots play it with `--seat network --opts '{"presetVersion":6}'`.

<!-- stories:begin -->
- **T2 (kingmaker).** Cautious pays or outbids. Aggressive arrests at the second card. Greedy for Union takes the
  betrothal, for Endure settles the heir. Always-defer laughs, lets them dine, and learns how the story ends.
- **T4 (regent).** Cautious shares the seal and buys it back. Aggressive keeps the guard, and arrests the regent when
  the grievance comes. Giving the regent the whole seal is for a player who needs the lords quiet now (it ends the
  crisis and has the best odds on the card). Always-defer ends with a regent for life. Greedy for Endure keeps the
  regent weak and pays for it: the risk of taking the seal is real only when the throne is already shaky.
- **T5 (exile).** Cautious writes a welcome, sends gold, and holds the bridges. Aggressive watches the roads and
  marches, at the risk of the throne. Greedy for Endure brings the exile home: no battle, and another heir. Greedy for
  Union takes the marriage. Never march when the realm is in crisis or the neighbour is much the larger.
- **T6 (unlooked).** Cautious buys the copies and reads them out later. Aggressive reads the decree aloud at once.
  Always-defer plays the fool to the end. Greedy for Endure buys the copies, or keeps smiling while the throne is
  shaky.
- **T8 (consort).** Cautious sends the letters on. Aggressive reads them and guards the door. Greedy for Union treats
  the treaty as a step to the claim. Always-defer trusts by neglect, which the consort takes for trust.
- **T9 (usurpersheir).** Cautious gives the graves back and burns or reads the letters. Aggressive dismisses the old
  servants and arrests the steward. Greedy for Endure gives the graves back (the throne is safer for years) and reads
  the letters.
- **T10 (chalice).** Cautious pays, or shares the purse and later names an heir. Aggressive taxes, then thanks the
  magnate and sends them home, or arrests. Refusing the magnate in a realm still in trouble works only if the treasury
  and the wars are put right within five years. Always-defer gives away the purse, the credit and in the end the rule.
  Greedy for Endure pays first and keeps the magnate out: every step the magnate is given costs Authority.
- **T11 (impostor).** Cautious hears the claimant and then pays them to go. Aggressive arrests them at once. Greedy
  for Endure hears them, then takes them in or pays; it does not let them gather an army. Watch the nurse: one who is
  moved and says nothing has seen the child.
- **T12 (loyalgeneral).** Cautious burns the list and locks the letter away. Aggressive arrests. Greedy for Endure
  pays: the grant and the reading both make the throne safer for fifteen years, and the arrest is the one option that
  can lose it at once. Always-defer never thanks the captain, and the ending says so.
- **T13 (curse).** Cautious pays the debt and does the letters on the day. Aggressive looks for the hand, and walks
  through the market. Greedy for Endure pays the debt (the throne is safer for years). Look for a culprit only when
  the chandler’s line points there.
- **T14 (mandate).** Cautious opens the granaries, later names an heir. Aggressive clears the steps. Always-defer uses
  the side door and puts the cord in a drawer. Greedy for Endure pays while the treasury allows it, and goes down in
  person only when much Authority is lost already or the throne is safe enough to bear ten uneasy years.
- **T15 (captive).** Cautious buys the key. Aggressive keeps the old guard and walks out or arrests. Greedy for Endure
  keeps the guard and buys. Always-defer signs, and rides round the courtyard for life.
- **T16 (nephew).** Cautious says nothing, or sends the child to school, and gives them work at sixteen. Aggressive
  sets a guard and later sends them over the border. Greedy for Endure names the child: a named heir makes the next
  succession calmer. A guard on the door is remembered.
- **T18 (election).** Cautious sends the presents, then names the heir. Aggressive refuses the oath and arrests the
  elector, which can cost the throne. Always-defer signs, keeps the promise and lets the electors choose. Greedy for
  Endure looks at the heir: put a grown one forward; if there is none, pay.
- **T21 (reformer).** Cautious settles twice. Aggressive measures everything and arrests the lord. Greedy for Riches
  sends the clerk home, for Endure buys the lords. Always-defer lets the court try her, and the village goes on paying
  for the lake.
- **T22 (conqueror).** Cautious shares out the provinces, or waits, and pays the captains after the death. Aggressive
  names nobody and later takes the keys. Greedy for Endure has the captains swear to the child and pays them. Read the
  quartermaster’s line: taking the keys from a loyal one gains nothing.
<!-- stories:end -->

## Shared setup (every persona, every driver)
Act like a sensible player before judging anything (in the browser: **after the first card**, or open the link with
`play=0`, since the first card can come within seconds):
- Declare the persona's ambition **before the first card**: `:amb=<k>` in `seat=`, or the dashboard's "Change ambition…"
  list while the first card is still coming (choosing it later restarts the reign and drops your choices).
- In the browser, set Sun to Follow, turn on Follow the story, and frame the realm's capital on land. Once seated, Follow
  follows your own realm (the realm chip on the timeline); keep it there: do not press its × (nor `Esc` with nothing else
  open: `Esc` first closes a popup, the Why panel, a replay or a selection) while following.
- "Extending to year N…" under the timeline is the history growing by itself, not a stall (v8).
- Read each reign summary ("The reign of … ends") in full before **Continue**: it lists every decision of the reign and
  what came of each; count those as visible consequences (v8).
- Take the throne of the top realm of the Factions list (most people) alive in the chosen year, so no persona starts on a
  dead seat.
- Use 16× between cards.

## cautious
- **Goal:** keep the realm safe and the throne secure.
- **Risk appetite:** lowest. On each card it takes the option with the lowest court risk (OPTION_RISK, the same table the
  court's own pick uses; the badges show the same thing in words).
- **Defers:** only a routine matter ("Routine business"), only when the court would pick the same option, and only if
  Authority stays at 80 or above.
- **Watches:** Authority, revolts, successions and wars on us.
- **Prompt:** "You are a careful ruler. Above all, avoid war, revolt and a lost throne. Read every option's badge and
  consequence line and take the safest. Leave a matter to the court only when it is routine, the court would choose what
  you would, and your Authority stays high. Report any card where every option felt dangerous or meaningless."

## aggressive
- **Goal:** war and expansion through the cards actually offered.
- **Risk appetite:** high. It prefers Strike, Fight on, Defy, Crush, Crush the pretender, Purge, Send settlers, Explore
  further, Refuse the debts, Call the bluff, Avenge it and Join the war (Garrison the town for a revolt). Where nothing is
  warlike, it takes the boldest option that is not a Wait, and after 5 such cards in a row it says "no lever for N cards".
- **Defers:** never.
- **Watches:** wars started and won, towns taken, realms ended.
- **Prompt:** "You are a conqueror. Grow the realm by war and settlement. Whenever a card offers a war or a strike, take it.
  Never let the court decide. Note how often the game gave you a chance to start a war and whether your wars visibly
  changed the map."

## always-defer
- **Goal:** none. It measures what the game does without a player.
- **Defers:** every card, through the real Do nothing button, with its Authority cost.
- **Prompt (LLM):** "Press Do nothing on every card. Report what the court chose, how Authority fell and what happened to
  the realm."

## random
- **Goal:** none. It is the null player, used for noise.
- **Policy:** uniform over the options plus Do nothing, from a seeded generator (seed × 7919 + 17; `--null N` re-runs it
  with N other seeds).

## greedy (`greedy:<AmbitionKind>`, default 1 Unify)
- **Goal:** maximise one declared ambition. The scripted version scores each option key by a per-ambition stance table
  (personas.ts AMBITION_STANCE; ties go to the lower risk).
- **Defers:** only when no option moves the ambition, the matter is routine and Authority stays at 70 or above. Never when
  Authority is below 60.
- **Watches:** for Unify, realm size and towns gained; for Riches, crops, ideas, settlers and peace; for Endure, safety and
  succession, and an overlord (becoming a vassal can come with no card: read the chronicle with Only <realm>); for Union,
  matches; for Monument, the "Odds the work is finished" line (years of work left, the yearly risk) and the masons' asks.
- **Prompt:** "You have one ambition: <ambition>. Declare it before the first card. Judge every card only by whether it
  moves you toward it. Note every card where no option could help ('no lever'), and say so when five cards in a row had
  none. For Endure: allies against a stronger neighbour and a war paid for by taxes rather than debt keep the realm alive,
  and a realm that bows to an overlord may be absorbed within years. For Monument: commission on 'A full treasury', pay
  when 'The masons ask for more', and keep the peace while it rises.
  At the end, report whether you achieved it and whether the game ever gave you a real way to."

## Self-scored competence (reported per run)
- **blind:** the persona's choice was made without information. Either every option said the same thing, or no option
  touched its goal.
- **levers:** cards that offered at least one option that moves the goal.
- **Verdicts:**
  - **game gives no lever:** the persona failed and saw 0 levers.
  - **bot weak:** it failed but another persona met the goal on the same seed.
  - **levers too weak:** it saw levers and no persona met the goal.
- v18 (2026-12-24, lane/sn0, primer v21): stances on the network's approach (Get to know an official, Offer them what they want, Lean on their weakness; aggressive
  leans, greedy Unify offers what they want). Cautious reads a network card's own risk word where it is worse than the table's: waiting for a crown that knows is grave.
- v19 (2026-12-24, lane/z1, primer v23): a war under way (WarTurn; SeatOptionKey 200-206). Aggressive and greedy Unify fight on with hired men, a better captain or a
  captain bought back; Endure, Riches and Monument send terms; nobody gives a town or the knee while Press on is not grave, everybody takes terms that pay us, and when
  Press on is grave terms or the line come before it (warSense). Cautious reads the card's own risk words on this card, as they move with the war.
- v20 (2026-12-24, lane/z3, written as v19 in the lane; primer v26): stances on the network's first act (link version 7): the answers at the door (Do them a kindness, Keep what we learned, Turn it into coin,
  Make a bargain, Take them in, Act against them, Back the first in line, Back the other one), Give a great evening, Pay for something for the town, and what the house is (A merchant
  house, A hidden order). Greedy Unify gives evenings and collects friends; Riches sells; Faith founds the order; aggressive keeps papers and makes enemies. The season's card uses the
  approach's keys (Offer them a purse, Offer them what they want, Lean on their weakness), so the old stances hold.
  Greedy reads the season's own warning: an ask after which "the purse would then lose" more than 3 marks a year is not made, and evenings and gifts wait until the purse gains 5 a year
  (it went broke every time without it: runs/z3/post7-first.txt).
- v21 (2026-12-25, lane/z2, written as v20 in the lane; primer v27): what binds a crown (Reckoning; SeatOptionKey 207-213). Everyone reads the two meters (bindSense): no order to lords who will likely not carry it out, "Order
  them home" when the card gives 6 in 10 or better, no spending to the last coin, the chest opened when Authority is low, a poor heir passed over from Authority 55, no waiting while a league stands.
  Unify arms the levies and offers charters; Endure opens the chest, pays its lenders and signs the lords' charter; aggressive commands, borrows, and does not sign (half the sense of the others: the careless one).
- v22 (2026-12-25, lane/z3, primer v29): stances on two things a realm we rule can be made to do (Call an ally into the war, Have the crown build): Riches and Monument build, aggressive calls allies.
- v24 (2026-12-25, lane/v8a, primer v33; v23 is another lane's): two kinds of card with the keys the personas know. Tidings (quiet years; from link version 9, primer v34) is judged by its options' own keys (Offer a match, Seek an ally,
  Garrison the town, Placate them, Raise taxes, Move the court, Quarantine the ports; Stay out, Stay at home, Ignore it leave it be). A realm we rule (NetNudge, from version 8 by its matter) offers Buy silence, Lie low,
  Stand behind the ruler, Pay them, Look over the officials, Turn to another realm and Have the ruler removed beside the old orders: every persona weighs them as on the cards they came from. No stance was changed.
- v25 (2026-12-25, lane/v10house, primer v36; link version 10): one new key, the great noble house as a network's third origin (A great noble house): aggressive, Unify and Union found it
  where the realm has one. Its own stories and the hidden order's two use the keys of the door, and its weddings, places and wards those of the season (Offer them a purse, Offer them what they want, Lean on
  their weakness), so the old stances hold. The network's rule players (scripts/netPlayers.ts) are told which house to found and may answer the stories.
- v26 (2026-12-25, lane/v11, primer v39; link version 11): eight new keys (SeatOptionKey 214-221). Unify and aggressive ask for towns (Unify buys them too), Riches founds fairs, lowers the tolls and takes silver from the beaten,
  Endure, Union and Monument make a friendly peace. On the card of an ambition that stands still greedy and cautious do not let it wait while an answer would move it. **Greedy now plays for the ambition the reign has set out for**, as
  the row under the title names it, and for its own only until one is taken and after it is done: before, a greedy player whose goal was not offered took another and then tended its own all the same. This moves its numbers in every
  version: compare versions only on runs with the same persona version.
