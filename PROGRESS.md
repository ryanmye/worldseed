# Lane R2 — throne war levers and balance (journal)

Worktree /home/claude/wsx-r2, branch lane/r2 from origin/main 30e3fe5; merged origin/main ece0052 (r4) at 1296188. Runs: /home/claude/runs/r2/.

## Done
- baseline bots on main 30e3fe5: runs/r2/before (78 rows)
- diagnosis probes: runs/r2/tools/probe-open.ts, probe-open2.ts, probe-heir.ts, replay-ev.ts (need a temporary hook line in
  seat/watch.ts seatWatch: `(globalThis as any).__seatProbe?.(s, st)` — never committed)
- seat/levers.ts openingCard (every year past the cooldown; claim to press = Opening info 100+adv*100; filters: reverse
  advantage, larger protector); orders/strike.ts (a card's War order declares at give); heirMatters + Heir cool 35;
  throne/variants.ts (regency/disaster/ally-call words, claim words, masons' ask number); Monument: asks 3, ask max(0.75 R°,
  0.3 treasury), longer builds, war stop 0.3; metrics ambitionCards/warCards/openings; primer v13; registry note
- bots runs: a1 (pre-strike, partial), a2 (strike, no filters), a3 (partial), a4 (filters, overrunCost 1)
- G0 OK x6 (runs/r2/g0.log, pre-merge)

## Final (after merging main 47587d3 incl. r1; snapshot runs/r2/snap-a6)
- tests 77/77 (runs/r2/tests-final2.log), G0 OK x6 (g0-final2.log), build OK (build2.log), realism off identical 0.325 (realism.log, pre-r1 merge)
- bots: runs/r2/a6, compare runs/r2/compare-a6.txt
- open: realistic old power (seed 1) Strike at 1081 -> lost by 1085 (aggressive, greedy:1, greedy:4, random#1002); suggested fix: no state Opening while the realm is a vassal or within ~10 years of a breakaway

## Earlier (snapshot runs/r2/snap-a5)
- final bots: runs/r2/a5 (`runs/r2/bots.sh runs/r2/a5 runs/r2/snap-a5`); compare: `python3 runs/r2/compare.py runs/r2/before runs/r2/a5`
- tests-final.log, g0-final.log, build.log, realism.log (one chained nohup job in snap-a5)

## Follow-up (coordinator)
- 778a6a1: no state Opening while a vassal/tributary or within 10 years of a usurpation/breakaway (levers.ts unsettled)
- 12e7d98: a card's war is declared at once only when not hopeless at the border (strike.ts: adv >= 0.45, theirs < 2x)
- lost (realistic, 13 runs): seed 7 before 0 / r1-only 0 / r2 a6 3 / fix a8 3; seed 1 before 11 / r1-only 10 / a6 12 / a8 12
  (runs/r2/r1only, a7, a8). Seed 7's three are late breakaways/usurpations after more conquest (Unify 7 vs 3-4): not accepted, reported.
