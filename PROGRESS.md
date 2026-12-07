# Lane R4 — throne text sweep + primer/personas/LLM brief (journal)
Worktree /home/claude/wsx-r4, branch lane/r4 from origin/main 30e3fe5. Runs/logs: /home/claude/runs/r4/.
Input: /home/claude/runs/llmpt3/REPORT-summary.md (THRONE "Text:"), log.md.

## Done (commits on lane/r4)
- 94544b4-ish "r4: throne text sweep…": all 15 text items + Riches off-by-one (sim/history/seat/ambitions.ts) + hazard
  arrow with equal numbers; tests src/ui/seat/throne/r4.test.ts (synthetic History, no sim).
- primer v12 + LLM_PLAYTESTER v3 (separate commit); personas v8 (separate commit, no policy change).
- seatFormat.test.ts: reads the stakes line where optionExpects is '' (Crush, Refuse the debts, masons' ask).

## Gates
- G0: OK all 3 seeds x both identities (runs/r4/g0.log).
- vitest: throne/ + seatFormat + decider + coverage (runs/r4/vitest-ui.log, seatFormat fixed after), seat sim tests +
  bots.test (runs/r4/vitest-sim.log): pass.
- typecheck/build: rerun after the ?raw import fix in r4.test.ts.

## Next
- `git fetch origin main && git merge origin/main`, re-run G0 + tests, push.
