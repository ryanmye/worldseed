# Lane W5 battle polish: journal
- Scratch: /home/claude/runs/w5 (probe/ = instrumented copy for army sizes, men-*.json rows, ab/ realism A/B, shots/, harness).
- Done: battle text, Why?, colour helpers, replay (close view, turning point, terrain, relief colour/counter), primer v17, `musters` term (off in every preset), tests src/ui/w5.test.ts.
- Running (simq queue is long): vitest -> /home/claude/runs/w5/test1.log; musters A/B `nohup bash /home/claude/runs/w5/ab.sh` (resumes; rows ab/{off,on}-SEED.jsonl), then `node --experimental-strip-types src/sim/history/realismStats.ts --from ab/off.jsonl --vs ab/on.jsonl` and --check ... --noise.
- Next: merge origin/main, G0 (default, off, v2), build, realism:check --tol 0 (off rows), push.
