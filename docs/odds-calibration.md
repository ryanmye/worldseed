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
1234; held out 1, 3, 99, 500, 2024, 31337 (first looked at after the constants were settled; looked
at again after one correction from the sim's own rule, not a refit: a house without an heir is contested with
`SUCCESSION.extinctContested`, 0.4, where the row had said 0); both presets each.
`scripts/odds/calibrate.ts` prints everything below. Neighbouring samples of one realm overlap, so there is less independent
evidence than n suggests.

## Held-out seeds, Brier score (lower is better; "constant" always says the group's own mean)
| sample | n | said before | says now | came true | Brier before | Brier now | constant |
|---|---|---|---|---|---|---|---|
| at war, both presets | 2757 | 0.27 | 0.32 | 0.31 | 0.268 | 0.195 | 0.213 |
| at war, realistic | 1464 | 0.27 | 0.32 | 0.31 | 0.277 | 0.195 | 0.214 |
| at war, dramatic | 1293 | 0.27 | 0.32 | 0.30 | 0.258 | 0.196 | 0.212 |
| at peace, both presets | 31167 | 0.63 | 0.43 | 0.44 | 0.285 | 0.219 | 0.246 |
| at peace, realistic | 15632 | 0.63 | 0.43 | 0.45 | 0.280 | 0.220 | 0.247 |
| at peace, dramatic | 15535 | 0.64 | 0.43 | 0.42 | 0.289 | 0.218 | 0.244 |
| crisis open | 3882 | 0.57 | 0.39 | 0.41 | 0.279 | 0.223 | 0.241 |
| year of a usurpation | 620 | 0.65 | 0.40 | 0.42 | 0.308 | 0.233 | 0.244 |
| year a war, crisis or usurpation opens | 3529 | 0.46 | 0.37 | 0.35 | 0.296 | 0.212 | 0.228 |
| at war, foe 0-0.6x | 1281 | 0.53 | 0.36 | 0.32 | 0.281 | 0.198 | 0.218 |
| at war, foe 0.6-1.3x | 661 | 0.20 | 0.35 | 0.38 | 0.269 | 0.219 | 0.234 |
| at war, foe 1.3-2x | 314 | 0.02 | 0.31 | 0.31 | 0.298 | 0.204 | 0.213 |
| at war, foe 2-4x | 381 | 0.00 | 0.26 | 0.27 | 0.267 | 0.185 | 0.196 |
| at war, foe 4x and more | 342 | 0.00 | 0.21 | 0.20 | 0.196 | 0.155 | 0.158 |

## Held-out reliability
At war:
| odds | n before | predicted | realised | n now | predicted | realised |
|---|---|---|---|---|---|---|
| 0-10% | 1155 | 0.01 | 0.26 | 120 | 0.05 | 0.00 |
| 10-20% | 219 | 0.15 | 0.37 | 312 | 0.16 | 0.12 |
| 20-30% | 231 | 0.25 | 0.37 | 690 | 0.25 | 0.22 |
| 30-40% | 231 | 0.35 | 0.30 | 896 | 0.35 | 0.36 |
| 40-50% | 255 | 0.45 | 0.33 | 605 | 0.44 | 0.44 |
| 50-60% | 282 | 0.55 | 0.37 | 115 | 0.54 | 0.50 |
| 60-70% | 214 | 0.65 | 0.33 | 19 | 0.63 | 0.74 |
| 70-80% | 100 | 0.74 | 0.31 | 0 | | |
| 80-90% | 41 | 0.85 | 0.34 | 0 | | |
| 90-100% | 29 | 0.95 | 0.38 | 0 | | |

At peace:
| odds | n before | predicted | realised | n now | predicted | realised |
|---|---|---|---|---|---|---|
| 0-10% | 488 | 0.05 | 0.18 | 896 | 0.04 | 0.01 |
| 10-20% | 566 | 0.15 | 0.24 | 871 | 0.16 | 0.13 |
| 20-30% | 962 | 0.25 | 0.27 | 3057 | 0.26 | 0.27 |
| 30-40% | 1723 | 0.35 | 0.31 | 6572 | 0.36 | 0.34 |
| 40-50% | 3235 | 0.46 | 0.34 | 10741 | 0.45 | 0.44 |
| 50-60% | 5248 | 0.55 | 0.37 | 6066 | 0.54 | 0.57 |
| 60-70% | 7740 | 0.66 | 0.43 | 2010 | 0.64 | 0.75 |
| 70-80% | 5335 | 0.74 | 0.49 | 852 | 0.74 | 0.80 |
| 80-90% | 2410 | 0.85 | 0.56 | 102 | 0.81 | 0.97 |
| 90-100% | 3460 | 0.97 | 0.63 | 0 | | |

## Reading it
- The old figure was worse than a constant in both groups: too high at peace (64% said, 44% came) and near 0 in most wars.
- The new one beats the constant by 8% at war and 11% at peace: right about the level, moderate at telling realms apart. Most of
  a realm's next 50 years is not in its present state.
- Left over (held-out): it runs a point high at war (4 points against foes under 0.6x our strength); at peace, figures above
  60% are 6-16 points too modest; crown defaults are under-predicted (8% said, 11% came).
- Rows are of unseated realms. A player's orders reach the odds through the row, but no seated runs were scored.
- "The realm still stands" is another question: 93% of great realms at peace do 50 years on, 89% of those at war, 72-75% of those
  at war with a foe twice their strength or more.

## A child on the throne (lane Y4, 2026-12-24)
AI play-test #5 read a rise of the odds when a child inherits (33 → 49, 29 → 49) as backwards. The samples say it is right; the
figure is unchanged, and only the why-line was reworded. Same samples, grid rows, both presets (`age`, `reign` of each row):

| sample | n | said | came true | Brier | constant |
|---|---|---|---|---|---|
| fit, ruler under 16, first 3 years | 675 | 0.46 | 0.44 | 0.230 | 0.247 |
| fit, ruler 16-39, first 3 years (no usurper) | 2906 | 0.43 | 0.44 | 0.233 | 0.247 |
| held-out, ruler under 16, first 3 years | 709 | 0.46 | 0.49 | 0.230 | 0.250 |
| held-out, ruler 16-39, first 3 years (no usurper) | 2895 | 0.42 | 0.43 | 0.228 | 0.245 |

The row before a death against the first after it, when a child under 16 follows: held-out (n 812) said 0.39 → 0.45, came true
0.38 → 0.48; fit (n 812) 0.39 → 0.46, 0.35 → 0.45. Of the held-out cases where the figure rose by 10 points or more (n 250): said
0.38 → 0.54, came true 0.40 → 0.52. The old ruler's row holds the succession about to come; once it has come, a young ruler has
fewer deaths in the next 50 years. A regency's weakness is in the figure (the open crisis), and is smaller than that.

## Still standing (lane hud9, 2026-12-25)
The second figure (`stillOfRow`, throne/odds.ts): the chance that the player still holds the throne after the same 50 years.
- **Shaken**: an overthrow, a contested succession, a crown default, a quarter of the people lost to risings, or a war lost badly
  (a quarter lost to others, bowed as a vassal, the realm's end).
- **The throne lost**, as the game ends a reign (seat/system.ts `resolve`, `SeatLost`): the realm ends and no living realm is ruled
  by the house (`SeatEnd.Conquered`), or the lords' league takes the throne (`SeatEnd.Overthrown`, link version 7 on). A coup without
  a league, a default, a rising or vassalage shakes it and leaves it held; a realm merged by a union of crowns passes the seat on.

Same method: `exp(-(expected endings))`, from the row's `WarLoss`, size and subjection and the lords' own `peril` and Authority
(`SeatBind`), and never below the unshaken odds (each ending is one of the blows). The realm's constants are fitted on the unseated
fit seeds above (a union's merger counted as standing); held-out seeds, n 33,924: told 97%, came 96%, at war with a foe 2-4x 81% / 78%,
4x and more 73% / 73%. The league's constants are fitted on 146 reigns of bots at versions 7 and 8.

Test: the 64 bots' reigns of seeds 6001-6020 at version 8, replayed, not used in any fit; every card with 50 years to come. Cards of
one reign overlap and only 9 reigns fell, so there is far less evidence than n suggests:

| cards | n | reigns | of them fell | told | came |
|---|---|---|---|---|---|
| all | 2795 | 64 | 9 | 96% | 97% |
| told 0-0.7 | 25 | 17 | 6 | 62% | 60% |
| told 0.7-0.85 | 64 | 21 | 5 | 79% | 77% |
| told 0.85-0.9 | 60 | 27 | 4 | 88% | 83% |
| told 0.9-0.95 | 444 | 50 | 7 | 93% | 92% |
| told 0.95-0.97 | 536 | 50 | 4 | 96% | 98% |
| told 0.97 and more | 1666 | 52 | 2 | 98% | 99% |
| league stands | 34 | 19 | 5 | 68% | 76% |
| no league, Authority under 30 | 55 | 12 | 3 | 84% | 78% |
| at peace | 2562 | 64 | 9 | 96% | 97% |
| at war | 233 | 45 | 6 | 92% | 93% |
| at war, foe 1.3x and more | 38 | 18 | 6 | 80% | 74% |

Mean gap by band 1.7 points, the largest 6. A subject realm's figure rests mostly on the unseated samples: none of the few played ones fell.
