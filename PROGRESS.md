# Lane R2 — throne war levers and balance (journal)

Worktree /home/claude/wsx-r2, branch lane/r2 from origin/main 30e3fe5. Runs: /home/claude/runs/r2/.

## Status
- [x] step 0: baseline bots on main 30e3fe5 (detached worktree runs/r2/base): runs/r2/before (78 rows, all.done)
- [x] step 1: diagnosis (probe runs/r2/tools/probe-open.ts, probe-heir.ts; they need a temporary hook line in seat/watch.ts
      seatWatch: `(globalThis as any).__seatProbe?.(s, st)` — never committed)
- [x] step 2: war levers: seat/levers.ts openingCard (every year past the cooldown; claim to press info 100+adv*100); cool 20
- [x] step 3: card mix: heirMatters (contest >= 0.45, or old and >= 0.3), Heir cool 35; text variants (throne/variants.ts)
- [x] step 4: Monument: asks 3 (cost max(1 R°, 0.3 treasury)), longer builds, war stop 0.3; masons say which ask; odds <= 95%
- [x] a2 (strike at give, before the protector/reverse filter): runs/r2/a2 — heir 9.9%, but aggressive lost early on 61343 dramatic and oldpower2 realistic
- [x] orders/strike.ts: a card's War order declares at give; G0 OK x6 (runs/r2/g0.log)
- [ ] step 5: acceptance bots: after (snapshot worktree runs/r2/snap-a1): `runs/r2/bots.sh runs/r2/a1 runs/r2/snap-a1`; current: a3 = `runs/r2/bots.sh runs/r2/a3 runs/r2/snap-a3` (Opening reverse-advantage + protector filter); tests: runs/r2/tests-1.log (nohup);
      compare: `python3 runs/r2/compare.py runs/r2/before runs/r2/a1`
- [ ] tests: src/ui/seat/throne/r2.test.ts (log runs/r2/test-r2.log) + touched files' tests; G0; realism off; build
- [ ] primer v12 + personas (if any change), merge origin/main, push

## Notes
- Snapshot worktrees (runs/r2/snap.sh <name>) so long bots runs don't see live edits.
