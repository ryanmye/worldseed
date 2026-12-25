# Registry: values used in code against values reserved in plans

Reconciled 2026-11-27 (lane/setup, after the outside evaluation). It covers `src/contract.ts` on main @ f20cb5f (coldwar merged) and the
unmerged lanes lane/citystates and lane/absentee. It also covers MASTER-PLAN §3 and every addendum, including
the shadow-network, throne-stories-arcs and battles-fiction addenda.

The plan freeze is in force (EVALUATION.md §3 P8). **Nothing new is reserved.** The reservations below stay so that parked
plans keep their numbers. Code reads every value by name. `src/registry.test.ts` checks two things: every enum of
`contract.ts` has unique values, and the EventType names and ids are unique.

## Duplicates in code
I scanned every PascalCase numeric enum in `src/**` and in all 21 lane worktrees, and compared values across trees.
**There is no duplicate value in code**, within a tree or between trees. The collisions were all in the plans, and they are
resolved below.

## EventType blocks
| range | owner | state |
|---|---|---|
| 160–173, 180 | merchants, families, orders, cradles | main |
| 182–184 | seat2: SeatDeclined, SeatReasserted, DeferBlamed | main |
| **185–187** | absentee: CouncilRuled, RuledInPerson, RulerTaken | lane/absentee (registered in the lane/absentee addendum) |
| 188–189 | — | free |
| 190–194 | grudges | main (195–199 spare) |
| 200–205 | city-states | lane/citystates (206–209 spare) |
| 210–214, 217 | finance | main (215, 216 and 218 reserved; 219 spare) |
| 220–227 | battles | main (228–229 spare) |
| 230–238 | beliefs | main |
| 240–246 | society | main |
| 250–253 | language-drift | main |
| 260–268 | disasters | main (269 locusts) |
| 270–279 | seat | main |
| 280–389 | riots, court, tech-tree, MIR, future-tech, future-politics, migration, infrastructure, character, scenarios, divine | reserved (§3.1) |
| 390–392 / 393–398 | barriers / cold war | reserved / main (coldwar merged, f20cb5f; 399 spare) |
| 400–404 | typology scripts | main (405–409 spare) |
| 410–419 | religious-evolution | reserved |
| 420–449 | shadow-network (449 SecretPassed) | **423 NetCrackdown (lane/sn0)**; the rest reserved (lanes snA–snC): the network's own story is `History.seat.network.log`, not events |
| 450–459 | throne stories (throne-stories-fiction's table 440–447 maps to 450–457) | reserved, none used by lane/ts0 (a story is told from `History.seat.stories`, not from events): lane tsA 450–452, tsB 453–456, tsC 457–459 |
| 460–469 | shadow-network A16 (460–466) | reserved, **parked** |
| 470–478 | battles-fiction | **470 BattleJoined, 471 WingDefected, 472 GeneralRecalled (lane/r5)**; 473–478 reserved (479 spare) |

## Shared enums (code / reserved / next free)
| enum | in code (main + lanes) | reserved | next |
|---|---|---|---|
| OrderKind | 0–20, 22, **136 Recall (lane/r5, battles-fiction's own row)**, **143 Commission (lane/n3c)**, **155 March (lane/w1)**, **120 ExileRises, 121 ExileHome (lane/tsB)**, **86 NetDoor, 90 NetHost (lane/z3)**, **85, 87–89, 92, 96, 100, 101, 103, 104, 108–112, 115, 116 (lane/sn0: NetVenue, NetFocus, NetInformer, NetAssassinate, NetBribe, NetSellIntel, NetCutLoose, NetSave, NetWant, NetRelocate, NetTie, NetRecommend, NetCutouts, NetRetrench, NetRacket, NetSacrifice, NetAfter)** (`ORDER_KIND_COUNT` 156; 21 Charter reserved; 84–135, 137–142 and 144–154 placeholder rows) | 23–83 §3.2; 84 Brink; 85–117 and 126–134 shadow; **118–125 throne arcs**; 135, 137–142 battles-fiction | 156 |
| DecisionKind | 0–17, 102–112 (n1 surfacing: the merged systems' cards), **113 Patronage (lane/n3c)**, **114 Recall (lane/r5; the next free value, per the coordinator; battles-fiction's 95 stays a placeholder)**, **125 FreeTown (lane/w1)**, **56–65, 72, 74–76 (lane/sn0: the shadow network's cards; 57 NetApproach)**, **66 NetDoor, 67 NetOrigin (lane/z3)** (`DECISION_KIND_COUNT` 126; 18–101 and 115–124 placeholder rows) | 18–54 §3.2; 55 Brink; 56–79 and 86–93 shadow; **80–85 throne arcs**; 94–101 battles-fiction | 126 |
| SeatOptionKey | 0–39, 160–166 (n1 surfacing), 167 DefyWithAlly and 168 KeepPaying (n3b), **169 Commission (n3c)**, **128 RecallVictor, 129 LetHimFinish (lane/r5, from battles-fiction's 128–159)**, **190 MarchOn (lane/w1)**, **60–106 (lane/sn0; the plan's own 60–127 names are void, the next free of the block is 122)**, **107–120 (lane/z3: the door, the evening, the good name, the origin)**, **121 OriginDuke (lane/v10house; also NetOrigin 2, NetTaleId 12–17, NetLog 42–43, live from link version 10, HOUSE_V in network/params.ts)** | **40–59 throne arcs** (were unassigned); 60–127 shadow; 130–159 battles-fiction | 170 |
| Seat decision `info` (lane/r1; no new enum ids) | Overlord 1 looming (n3b), **2 bowed as vassal, 3 bowed as tributary, 4 vassal (overlord near), 5 vassal (far), 6 tributary, 7 absorption looms (chiefdom test)**; Crisis 1000+cause (n3d), **2000+cause a seizure after a death**; Revolt 0–1, 2 breakaway (n3d), **3 provinces rise**; AllyCalls **the war id** (`sim/history/seat/hiddenDrama.ts`) | R1's block if new ids are needed: DecisionKind 115–119, SeatOptionKey 170–179, OrderKind 145–149 (114 / 136 taken by R5); **none used** | — |
| AmbitionKind | 0–5 | 6–15 character; 16–29 and **34–39** shadow (confirmed); **30–33 throne arcs** | 40 |
| SeatEnd | 0–3, **5 Broken (lane/sn0)** | 4 LineEnded (character); 5 Broken, 6 Legitimate, 7 SecretDied, 8 WentOpen (shadow) | 9 |
| SeatKind | 0–4, **5 Network (lane/sn0)** | — | 6 |
| ReignEnd | 0–8, **10 Murdered (lane/sn0)** | 9–15 §3.2; 16 Abdicated (throne arcs) | 17 |
| AccessionHow | 0–6 | 7–10 §3.2; 11 Restored (throne arcs) | 12 |
| GrievanceKind | 0–11 (lane/r5: 11 GeneralTurned also records a wing turned in battle, WingDefected 471) | 12–16 §3.2; 17 ProxyAid (coldwar, main); 18 Covert (shadow); 19 Abandoned, 20 Massacre (battles-fiction) | 21 |
| UnrestPart | 0–13, 22–26, **27 Shock (causal; was missing from §3.2)**, 28 Deference (`UNREST_PARTS` 32) | 14–21 riots and court; 29 Incited, 30 Purge, 31 Denounced (shadow) | full: the next part must raise `UNREST_PARTS` |
| RivalryPart | 0–14 (13 Secession, 14 Alarm: causal), 15 ColdWar (coldwar, main) | — | full (`RIVALRY_PARTS` 16) |
| DeferenceCause (`rulers/deference.ts`) | 0–6 | 7 Puppet, 8 Captured, 9 Scandal (shadow) | 10 |
| CommanderFate | 0–8, **10 Recalled (lane/r5)** | 9 Murdered (shadow) | 11 |
| BattleKind / BattleWeather | 0–5 / 0–4 | 6–7 / 5–6 (battles-fiction) | 8 / 7 |
| OrderRole | 0–7, 11 Decision, 12 Heir, **13 Network, 14 NetTarget (lane/sn0)** | 8–10 §3.2; 13–18 shadow | 19 |
| OrderReason | 0–28, **39 Rising, 40 AtWar (lane/n3c)** | 29–31 and 33–38 §3.2; **32 is spare: character reuses 24 OutOfReach** (R4) | 41 |
| RevoltCause | 0–5, 7; 6 Burghers (lane/citystates) | 8–18 §3.2 | 19 |
| FamilyRuin | 0–5 | 6 Exposed (shadow) | 7 |
| LenderKind | 0–2 | 3 Person (character), 4 Network (shadow) | 5 |
| BondKind / BondEnd | 0–2, 3 Charter (lane/citystates) / 0–6 | 4–5 / — (§3.2) | 6 / 7 |
| WarMotive | 0–6 (6 Crisis) | — | 7 |
| CommanderTrait (lane/r5, `Commanders.trait`) | 0 Steady, 1 Bold, 2 Cautious, 3 Cunning, 4 Beloved | — | 5 |
| BattleCourse bits (`Battles.course`, Uint16) | 0–12 (n5), **8192 Joined, 16384 Defected, 32768 ThirdDef (lane/r5)** | — | full |

Phase R blocks (coordinator, 2026-12-07): R5 DecisionKind 114, OrderKind 136; R1 DecisionKind 115–119, SeatOptionKey 170–179,
OrderKind 145–149; **R2 DecisionKind 120–124, SeatOptionKey 180–189, OrderKind 150–154** (lane/r2 uses none of them: its claim to
press is an Opening, DecisionKind 1, with `info` 100–199 = 100 + the border advantage x 100; seat/levers.ts claimInfo).
Round 4 (2026-12-23): **W1 DecisionKind 125–129, SeatOptionKey 190–199, OrderKind 155–159** (used: 125 FreeTown, 190 MarchOn,
155 March; new decision columns `foeStart`, `foePolity`, `foeRole`, `foeStrength`, `foeJoin`: seat/foes.ts).

## The ambition and the rival (lane/y2, 2026-12-24)
Live from link version 6 (`RIVAL_V`, presets.ts; until LINK_VERSION is 6 a run asks for it with `presetVersion: 6`, a link with `v=6`). sim/history/seat/goals.ts, seat/rival.ts.
| ids | in code | free |
|---|---|---|
| DecisionKind 126–129 | 126 Ambition, 127 Rival (`info` = the row of `History.seat.rivals` x 8 + RivalStage). `DECISION_KIND_COUNT` 128 | 128–129 |
| SeatOptionKey 191–199 | 191–196 the six ambitions, 197 PayRival, 198 YieldTown, 199 Reprisal | — |
| OrderKind 156–159 | 156 BuyPeace, 157 CedeTown, 158 Dowry, 159 Reprisal. `ORDER_KIND_COUNT` 160 | — |
| EventType 473–478 | 473 RivalRose, 474 RivalActed, 475 RivalEnded | 476–478 |
| new enums | RivalKind, RivalWhy, RivalAct (to 22 Held), RivalEnd (to 10 Held), RivalStage (to 4 Eve) (contract.ts) | — |
| RNG stream | `'history-rival'` (seated runs of link version 6 only) | — |

## The war steered (lane/z1, 2026-12-24)
Live from link version 7 (`STEER_V`, presets.ts; until LINK_VERSION is 7 a run asks for it with `presetVersion: 7`, a link with `v=7`). sim/history/seat/steer.ts, steerParams.ts, ui/seat/throne/steer.ts.
| ids | in code | free |
|---|---|---|
| DecisionKind 128–129 | 128 WarTurn (`info` = the row of `History.seat.steers`; `subject` the enemy). | 129 (lane Z2) |
| SeatOptionKey 200–209 | 200 PressOn, 201 SeekTerms, 202 ChangeCaptain, 203 HoldLine, 204 HireMen, 205 RansomOurs, 206 SellTheirs | 207–209 (lane Z2) |
| OrderKind 160–164 | 160 Terms, 161 Captain, 162 HoldLine, 163 HireMen, 164 Captive (161 and 164: target a row of History.commanders). `ORDER_KIND_COUNT` 165 | — |
| EventType 476–478 | 476 TermsSigned | 477–478 |
| new enums, columns | SteerWhy, TermsKind; SeatDecisions `foeCost`, `foeWin` (seat/foes.ts warOdds) | — |
| RNG stream | `'history-steer'` (seated runs of link version 7 only) | — |

## What binds a crown (lane/z2, 2026-12-24)
Live from link version 7 (`BIND_V`, seat/bindParams.ts; asked for as Z1's `STEER_V` is). sim/history/seat/bind.ts, bindParams.ts, ui/seat/throne/bind.ts; the short card: ui/seat/throne/brief.ts (all links, display only).
| ids | in code | free |
|---|---|---|
| DecisionKind 129 | Reckoning (`info` = ReckonWhy: 0 full chest, 1 empty chest, 2 the lenders' day, 3 the lords' league). `DECISION_KIND_COUNT` 130 | — |
| SeatOptionKey 207–216 | 207 FaceDown, 208 OpenChest, 209 ArmLevies, 210 TakeLoan, 211 PayLenders, 212 GiveCustoms, 213 GrantRights | 214–216 |
| OrderKind 165–168 | 165 Command, 166 Purse (target: a PurseDeed), 167 Rights. `ORDER_KIND_COUNT` 168 | 168 |
| OrderReason | 41 Disobeyed | — |
| new enums, columns | ReckonWhy, PurseDeed, BindWhy; `History.seat.binds` (SeatBind, one row per decision; absent before version 7); SeatEnd.Overthrown now also ends a Polity seat | — |
| RNG stream | `'history-bind'` (seated runs of link version 7 only) | — |

## Quiet years, long wars, the realm held (lane/v8a, 2026-12-25)
Live from link version 8 (`QUIET_V`, presets.ts; an older link has none of it). sim/history/seat/quiet.ts, seat/steer.ts `due`, network/hold.ts, ui/seat/throne/tidings.ts, ui/seat/network/hold.ts.
| ids | in code | free |
|---|---|---|
| DecisionKind 130 | Tidings (`info` = the row of `History.seat.tidings`; `subject` the realm or the town). `DECISION_KIND_COUNT` 131 | — |
| NetNudge `info` | HoldMatter 0–7 in the low three bits; Cold (5): the person x 8 | — |
| new enums, columns | TidingWhy 0–10, SteerWhy 10 Stands, 11 Again; Borrow (26) on a WarTurn card; HoldMatter; `History.seat.tidings` (SeatTiding), `SeatNetwork.telling` (the world's own number, for the stories' words): absent before version 8 (`tidings` before version 9, `TIDINGS_V`) | — |
| lane/v9a | TroubleWhy 0–7 (`SeatTiding.trouble`: what puts the realm in danger already) | — |
| RNG stream | none (pure reads) | — |

## Ambitions that move, a war's end (lane/v11, 2026-12-25)
Live from link version 11 (`AIMS_V`, presets.ts; an older link has none of it). sim/history/seat/aims.ts, aimParams.ts, peace.ts, goals.ts `measured`; ui/seat/throne/aims.ts, peaceCard.ts; network/houseTales.ts `letterOf`.
| ids | in code | free |
|---|---|---|
| OrderKind 168 | Cause (target: a town or a polity x 16 + a CauseDeed). `ORDER_KIND_COUNT` 169 | — |
| SeatOptionKey 214–229 | 214 AskTown, 215 BuyTown, 216 HoldFair, 217 LowerTolls, 218 NewAim, 219 TakeSilver, 220 MendPeace, 221 PayWidows (214–216 were kept for lane Z2) | 222–229 |
| new enums, values | TidingWhy 11 Aim, 12 WarOver; CauseDeed 0–7; AimWhy 0–10; BindWhy 19 Snubbed, 20 Gave, 21 Soft; NetTaleId 22 Debts, 23 Guest; `SeatTiding.aim`, `.peace`, `.deeds` | — |
| RNG stream | `'history-aims'` (seated runs of link version 11 only) | — |

## Throne stories (lane/ts0, 2026-12-24)
Live from link version 5 (`STORIES_V`, presets.ts: version 4 plus the stories). The tables' numbers for these ids are in sim/history/seat/stories/params.ts, not in seat/params.ts.
| ids | in code | free, by story lane |
|---|---|---|
| DecisionKind 80–85 | all six, by family: 80 StoryCourt, 81 StoryCaptain (lane tsA); 82 StoryKin, 83 StoryClaim (tsB); 84 StoryCrown, 85 StoryRealm (tsC). `info` = the run's index in `History.seat.stories` x 8 + the card's stage | — |
| SeatOptionKey 40–59 | 40–53: what a course of action means in any story (StoryEntrust … StoryMarch) | 54–55 tsA, 56–57 tsB, 58–59 tsC |
| OrderKind 118–125 | 120 ExileRises, 121 ExileHome (tsB: T5, T11; target a row of the claimants, rulers/claimants.ts; draws from `history-claimants`); the other stories use Placate, Purge, Levy, Designate | 118–119 tsA, 122 tsB, 123–125 tsC |
| AmbitionKind 30–33 | none | not assigned |

## HistoryOptions (§3.3 additions)
On main: `oaths`, `balance`, `arms`, `families`, `finance`, `society`, `beliefs`, `barriers`, `disasters`, `battles`,
`language`, `typology`, `causes`, `seat`, `coldWars`, `warRestraint` and **`preset`** (lane/setup; `src/sim/history/presets.ts`).
`preset` is `'off' | 'realistic' | 'dramatic'`, and the default is **realistic** (owner decision (b)). Realistic turns on
oaths, balance, arms, finance, beliefs, barriers, battles, society, and disasters with DX.feedback. Dramatic adds
families, coldWars, warRestraint, absentee and causes. Off turns them all off.

The URL link version is **`v=8`** (lane/v8a, QUIET_V; 5 STORIES_V, 6 RIVAL_V, NETWORK_V, 7 STEER_V, BIND_V, OPEN_V: only seated runs differ from version 4). In round 4 it was **`v=4`** ( the battle term `musters` in both presets, the throne's war-honesty rules from WAR_HONESTY_V; a v=3 link sets `presetVersion: 3`). Before round 4 it was **`v=3`** (lane/r5: the battles-fiction terms in the presets; a v=2 link sets `presetVersion: 2` and replays with version 2's expansion, presets.ts PARAMS_BY_VERSION). Before lane/r5 it was **`v=2`**. A link without `v` replays with preset off, so old links keep their history. G0 has two
identities: `G0_GOLDENS` for realistic and `G0_OFF_GOLDENS` for off (the 8cabf09 values). In lanes:
`governments` (citystates). Lane/r5: `presetVersion` (the link version of a preset expansion); battle terms (PresetParams, not options) `rainCap`, `traits`, `relief`, `defect`, `recall`; RNG stream `'history-battles-course'` (n5's, now also lane/r5's draws). `absentee` is on main (17ae06d).

## Plan collisions resolved (these supersede the plan text)
1. **Shadow-network "A16 framework" line** (EventType 454–456, OrderKind 121–126, DecisionKind 84–87, AmbitionKind 26–35) is
   **void**: it collided with the throne arcs. Only the renumbered A16 line holds (460–469, 126–134, 86–93, 24–29 and 34–39).
2. **throne-stories-fiction.md**: its EventType 440–447, DecisionKind 73–78, OrderKind 108+ and AmbitionKind 22–25 are void.
   The throne arcs use 450–459, 80–85, 118–125 and 30–33. Its "next free" notes are stale: SeatEnd next 6 and AmbitionKind
   next 22 are wrong, and this table holds the correct values. SeatOptionKey 40–59 is assigned to the throne arcs, because they
   had none.
3. **Shadow AmbitionKind 34–39** was marked "needs confirmation". It is confirmed, since 24–29 hold only 6 of its 12
   ambitions. The next free value is 40.
4. **OrderReason 32 OutOfReach** (character) duplicates the base `OrderReason.OutOfReach` = 24. Character reuses 24, and 32 is
   spare.
5. **UnrestPart 27 Shock** (causal-explorer, on main) was in code but in no registry. It is registered here.
6. The barriers addendum text "RivalryPart 13 ColdWar" was already corrected by the coordinator to **15**, which is the value
   coldwar uses on main.
