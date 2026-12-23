# Lane W2 (odds model): progress

## What the odds computed before this lane (main 8cd9a7f)
`oddsOfRow` (src/ui/seat/throne/hudModel.ts), from the HUD row recorded at a decision (src/sim/history/seat/hud.ts):

    odds = exp(-50 x rate) x (0.7 if a succession crisis or regency is open) x (0.5 if a crown default is due)
    rate = Overthrow + Contest x DeathYear + min(0.05, Default) + min(1, 4 x LostShare) + WarLoss
    WarLoss = min(0.15, 0.03 x (strongest believed foe / us)^2) while at war, else 0

- Every rate, including WarLoss, the crisis part of Overthrow (x (1 + exhaustion + crisis + 2 if a war was lost within 10 y))
  and this ruler's own age and ability, is held for 50 years. An even war is 3% a year: exp(-1.5) = 22% on its own; a foe of
  1.2x is 4.3% a year: x 0.12 (17% -> 2%).
- Contest is 0 while a crisis is open (the sim draws no contest then), so opening a crisis removes Contest x DeathYear x 50 from
  the exponent and only costs x 0.7: the odds rise. A usurper is "not exposed" for 2 years (Overthrow = 0) and is usually
  young and able, so a usurpation raises them too. That is a flaw in the estimate, not only in the why-line.
- The why-line puts each part back alone and names the part that undoes most of the move, so it truthfully named
  "a contested succession less near" for a rise the crisis itself caused.
- The figure's meaning (primer, tooltip): no blow in 50 years (overthrow, contested succession, default, a quarter of the
  realm lost to risings, a war lost badly), not "the realm still exists", though the label says "stands".

## Next
Collect: `scripts/odds/collect.ts` into /home/claude/runs/w2/data (resumable).
