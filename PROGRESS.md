# Lane R1: the throne's hidden drama onto cards (journal)

Worktree /home/claude/wsx-r1, branch lane/r1 from origin/main 30e3fe5. Runs: /home/claude/runs/r1/.

## Findings (step 0)
- Tidu (seed 61343, play-test #3 URL in runs/r1/tidu-orders.txt) replays exactly: 840 BecameVassal (Overlord card dropped by
  minGap: last card 838), 842 Tidar III (same house, dynasty 1) seizes the throne after Tidar II died naturally (ReignEnd 1, how 3:
  the coup card needs Deposed/Overthrown; the SuccessionCrisis card is a Crisis repeat within 20 y of 838's), 845 Iakura secedes
  (PolityFounded parent 0) + Rahe, Suhe break away: members 20 -> 3 (Revolt cooldown 40: last Revolt card 815), 850 absorbed by
  formation.ts absorption() (a chiefdom: < POLITY.absorbMembers members; ratio already 3.0 from 845), NOT bonds.ts (bond age 10).
- Uhulaun (seed 1, old power): 1082 defied (freed), 1120 overawe() made it Glakul's vassal again (BecameVassal); the 1120 card
  was the plain "pays ... the overlord is far" text.

## Steps
1. sim: seat/hiddenDrama.ts (new) + small hooks in watch.ts; seat/looming.ts (absorption tests as pure reads)
2. ui: throne/hiddenText.ts (new) + hooks in seatFormat/stakes/callbacks (news lines for bond changes)
3. bots: metric bigLossSeen (src/bots/losses.ts), personas/primer bump, coverage.test
4. acceptance: before (base = 30e3fe5 + metric) / after, 3 seats x 2 presets x all personas x 300 y

## Done
(none yet)

## Next commands
see steps
