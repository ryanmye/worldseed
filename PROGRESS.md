# lane W6 (watch mode)
- Measure: /home/claude/runs/w6/{before,watch}.sh <seeds> (src/ui/story/watchStats.ts, histories cached there); results watch.jsonl, before.txt, after.txt.
- Done and pushed: (1) scheduler, (2) year= past 2000, (4) seat replay at the live card with Past reigns, browser-checked (link-new2.out, seat-new2.out/png).
- (3) hang at 2198: no JS hang reproduced (base played 1960-2278 at 4x, hang-base2/browse.out). Base at 1440x900 under software GL gives the same
  signature: clicks time out at 8 s while evaluate still answers (click-base.out). Eased, not a root-caused app hang.
- Idle, paused with Follow on: 0 frames asked, 0.04 s script in 20 s.
- Gates: runs/w6/g0.log, vitest.log, final.log. No file under src/sim changed.
- Merge with W3: see /home/claude/wsx-w3/PROGRESS.md; both lanes wrote primer v17.
