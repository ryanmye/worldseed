# lane W6 (watch mode)
- Measure: /home/claude/runs/w6/{before,watch}.sh <args> (src/ui/story/watchStats.ts, histories cached there); results watch.jsonl.
- Done: (1) scheduler: watchPace.ts (great events, small news, gap limits), plan.ts must/minor/gaps, director.ts slows on the way in and
  chains close great events; cause of "no captions at 4x": playback ran >5 y past the beat within the ease, so the caption went after 0.35 s.
  (2) year= past 2000 (historyView holdingYear, storyView holding/openPaused). (4) seat replay goes to the live card (seatController replayStart).
- Next: browser check of all three; (3) the hang at 2198 seed 42 follow=realm:auto 4x: reproduce with the base build (runs/w6/dist-base); idle CPU; primer; merge origin/main; gates; push.
