# Lane R3 — follow-a-realm controls + watch UI fixes (from AI play-test #3)
Worktree /home/claude/wsx-r3, branch lane/r3 from origin/main 30e3fe5. Runs: /home/claude/runs/r3/. Shots: /home/claude/eval/r3/.
Tools: /home/claude/runs/r3/tools (launch.sh = headless Chrome CDP :9373; act.mjs/ev.mjs/hover.mjs/logwatch.mjs). Dev server: `npx vite --port 5373` in worktree (log runs/r3/vite.log).
## Status
- [x] 1 follow-realm controls (commits on lane/r3) - verified in browser: Esc order, untick, × , realm card reveal, landing start 1090 Gonem
- [x] 2 name drift (landmarkNameSaid/townNameSaid in ui/languageData.ts; labels.ts spoken) - Ana label verified
- [x] 3 layout/small UI (chronicle min-height, comma, caption lag 5, Space, quiet notice, hazard arrow)
- [x] 4 untested: Read more, strip jump, R collapsed, hover-hold all OK in browser
- [x] primer v12, personas v8 (separate commit)
- [ ] gates: r3.test.ts (runs/r3/test-r3.log), coverage.test, realmFollow.test, typecheck, build, G0; merge origin/main; push
