# The 50-year odds, checked against the sim (lane W2, 2026-12-24)

The throne HUD's figure ("Odds of 50 years unshaken", src/ui/seat/throne/odds.ts) is the chance that a realm has no blow in the
next 50 years: no overthrow, contested succession, crown default, a quarter of its people lost to risings, or a war lost badly
(a quarter lost to others, bowed as a vassal, or the realm's end).

**Before** (main 8cd9a7f): `exp(-50 x (Overthrow + Contest x DeathYear + min(0.05, Default) + min(1, 4 x LostShare) + WarLoss))`,
x 0.7 in an open crisis, x 0.5 with a default due; `WarLoss = min(0.15, 0.03 x ratio^2)`. Every hazard of the moment held for 50
years. In a crisis `Contest` is 0 (the sim draws none then), so a crisis raised the figure.

**Now**: `exp(-(sum of the parts))`, each part the expected blows of its kind: what is under way for its own years (a war 5.5
more years, a crisis 5, an order's cover 10, this ruler for the life table's years), then the realm's ordinary risk. The
constants are in `ODDS`, each with its meaning.

## Data
`scripts/odds/collect.ts`: unseated histories, years 400-1950, the 15 largest realms every 5th year (and every year a war, crisis
or usurpation opened): the HUD row the throne would show, and the blows that followed. Fitted on seeds 7, 11, 23, 42, 61343,
1234; held out 1, 3, 99, 500, 2024, 31337 (looked at once, after the constants were settled); both presets each.
`scripts/odds/calibrate.ts` prints everything below. Neighbouring samples of one realm overlap, so there is less independent
evidence than n suggests.

## Held-out seeds, Brier score (lower is better; "constant" always says the group's own mean)
| sample | n | said before | says now | came true | Brier before | Brier now | constant |
|---|---|---|---|---|---|---|---|
| at war, both presets | 2757 | 0.27 | 0.34 | 0.31 | 0.268 | 0.197 | 0.213 |
| at war, realistic | 1464 | 0.27 | 0.34 | 0.31 | 0.277 | 0.197 | 0.214 |
| at war, dramatic | 1293 | 0.27 | 0.33 | 0.30 | 0.258 | 0.197 | 0.212 |
| at peace, both presets | 31167 | 0.63 | 0.45 | 0.44 | 0.285 | 0.222 | 0.246 |
| at peace, realistic | 15632 | 0.63 | 0.45 | 0.45 | 0.280 | 0.222 | 0.247 |
| at peace, dramatic | 15535 | 0.64 | 0.45 | 0.42 | 0.289 | 0.221 | 0.244 |
| crisis open | 3882 | 0.57 | 0.41 | 0.41 | 0.279 | 0.225 | 0.241 |
| year of a usurpation | 620 | 0.65 | 0.41 | 0.42 | 0.308 | 0.233 | 0.244 |
| year a war, crisis or usurpation opens | 3529 | 0.46 | 0.39 | 0.35 | 0.296 | 0.215 | 0.228 |
| at war, foe 0-0.6x | 1281 | 0.53 | 0.37 | 0.32 | 0.281 | 0.204 | 0.218 |
| at war, foe 0.6-1.3x | 661 | 0.20 | 0.37 | 0.38 | 0.269 | 0.218 | 0.234 |
| at war, foe 1.3-2x | 314 | 0.02 | 0.33 | 0.31 | 0.298 | 0.205 | 0.213 |
| at war, foe 2-4x | 381 | 0.00 | 0.28 | 0.27 | 0.267 | 0.184 | 0.196 |
| at war, foe 4x and more | 342 | 0.00 | 0.22 | 0.20 | 0.196 | 0.155 | 0.158 |

## Held-out reliability
At war:
| odds | n before | predicted | realised | n now | predicted | realised |
|---|---|---|---|---|---|---|
| 0-10% | 1155 | 0.01 | 0.26 | 115 | 0.04 | 0.00 |
| 10-20% | 219 | 0.15 | 0.37 | 280 | 0.16 | 0.12 |
| 20-30% | 231 | 0.25 | 0.37 | 636 | 0.25 | 0.20 |
| 30-40% | 231 | 0.35 | 0.30 | 850 | 0.35 | 0.36 |
| 40-50% | 255 | 0.45 | 0.33 | 638 | 0.44 | 0.43 |
| 50-60% | 282 | 0.55 | 0.37 | 186 | 0.55 | 0.47 |
| 60-70% | 214 | 0.65 | 0.33 | 52 | 0.63 | 0.52 |
| 70-80% | 100 | 0.74 | 0.31 | 0 | | |
| 80-90% | 41 | 0.85 | 0.34 | 0 | | |
| 90-100% | 29 | 0.95 | 0.38 | 0 | | |

At peace:
| odds | n before | predicted | realised | n now | predicted | realised |
|---|---|---|---|---|---|---|
| 0-10% | 488 | 0.05 | 0.18 | 872 | 0.04 | 0.01 |
| 10-20% | 566 | 0.15 | 0.24 | 807 | 0.16 | 0.12 |
| 20-30% | 962 | 0.25 | 0.27 | 2798 | 0.26 | 0.26 |
| 30-40% | 1723 | 0.35 | 0.31 | 5789 | 0.36 | 0.33 |
| 40-50% | 3236 | 0.46 | 0.35 | 10115 | 0.45 | 0.43 |
| 50-60% | 5248 | 0.55 | 0.37 | 6199 | 0.54 | 0.56 |
| 60-70% | 7740 | 0.66 | 0.43 | 3164 | 0.65 | 0.64 |
| 70-80% | 5335 | 0.74 | 0.49 | 1311 | 0.74 | 0.71 |
| 80-90% | 2409 | 0.85 | 0.56 | 112 | 0.81 | 0.97 |
| 90-100% | 3460 | 0.97 | 0.63 | 0 | | |

## Reading it
- The old figure was worse than a constant in both groups: too high at peace (64% said, 44% came) and near 0 in most wars.
- The new one beats the constant by 8-10%: it is honest about the level, and it ranks realms moderately, no more. Most of a
  realm's next 50 years is not in its present state.
- Left over: at war it runs 3 points high on the held-out seeds, mostly against foes under 0.6x our strength; crown defaults
  are under-predicted there (8% said, 11% came).
- "The realm still stands" is another question: 93% of great realms at peace do 50 years on, 89% of those at war, 72-75% of those
  at war with a foe twice their strength or more.
