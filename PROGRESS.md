# W3 endings (lane/w3)
- [x] 2 follow a realm: src/ui/story/realmTurns.ts (turning points as beats, captions, hand-over line), realmFollow.ts, storyView.ts
- [x] 1 how a war ended: src/ui/seat/throne/warEnd.ts (card box, feed, reign summary, seat lost); no new card
- [x] 3 "A common enemy" names the rival (watch.ts info = the foe; hiddenText.ts)
- [x] 4 old great power: first card the warning (onboardPolicy.ts: seat from 1094, was 1080)
- [x] cards per reign before/after: identical (runs/w3/cmp.py against runs/llmpt4/bots); primer v17, personas v12
- [x] gates: G0 (default, off, v2) OK, typecheck, build, 128 touched tests; origin/main still 8cd9a7f

## Merging with lane/w6 (realmFollow.ts, the one code conflict)
Keep W3's `turnKind = findTurns(...)` and W6's `minor`, `great`, `must`; then
    const turnYears = new Set<number>()
    for (let n = 0; n < E; n++) if (turnKind[n]) turnYears.add(years[n])
    for (let n = 0; n < E; n++) must[n] = turnKind[n] ? 1 : must[n] && !turnYears.has(years[n]) ? 1 : 0
    const plan = withTurns(buildStoryPlan(sd, years, { ..., must, minor, gaps: REALM_GAPS }), turnKind, sd, years)
Tried: with both, Lekosu's 2193, 2194, 2279 and 2320 all show at 1x, 4x and 16x (runs/w3/play.ts). W3 alone relies on W6's
director for turning points close to another beat (2193 at 1x, 2320 at 4x are passed over by the old one).
