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
- 505a28b sim hooks (hiddenDrama.ts, looming.ts); 663d1c3 metric (src/bots/losses.ts, funHarness column);
  fd77990 UI words (throne/hiddenText.ts), primer v12; personas v8 (separate commit); 3683dd1 lone breakaways urgent, kinsman coup text
- baseline: runs/r1/base = 30e3fe5 + the metric patch; runs/r1/before (bots.sh), nohup, resumable

## Results (runs/r1/before vs runs/r1/after; compare.py; absorb-{before,after}.jsonl recount the lost runs' absorptions)
- big losses seen: 247/502 = 49% -> 526/539 = 98% (vassal 38/77 -> 120/124, usurp 108/129 -> 97/99, breakaway 101/296 ->
  309/316); absorptions (lost runs, replayed): before 6/9 seen, after 3/4
- lost 18 -> 15 of 78; ambitions/run 2.45 -> 2.67 (Unify 11 -> 17); visible 0.668 -> 0.679; kinds 11.7 -> 12.1; cards 45.2 -> 48.9
- tests: tests-1.log (2 failed, fixed), tests-2.log 7/7

## Current
- DONE: merged origin/main ece0052 (primer v13, personas v9); final tests 63/63 (tests-final.log), G0 6/6 OK after merge (g0-final.log), typecheck, build OK
