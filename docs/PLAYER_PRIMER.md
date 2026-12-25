# worldseed player primer

Version: 39 (src/bots/primer.ts PRIMER_VERSION). Every UI-driven bot (scripts/bots-ui.mjs) and every LLM play-tester reads
this file, and nothing else, to learn how to play. Each item was checked against the code named beside it. A lane that
changes the UI controls, the cards, the orders or the seat options updates this file and bumps the version (see
_LANE_BRIEF.md "Bots and primer"). `src/bots/coverage.test.ts` fails when a keyboard shortcut or a decision kind is missing here.

Changelog:
- v1 (2026-11-27, lane/bots): first version, from origin/main f20cb5f.
- v2 (2026-11-27, lane/setup merge): presets (the start page's History toggle, `v=2`, `preset=`, per-switch overrides) and the throne link.
- v3 (2026-11-27, lane/onboard merge): play paths on the start page, Follow on by default for first visits, the context panel and "More panels", the drama strip, caption Share and Watch the battle, inline battle replays, caption swipe on a phone.
- v4 (2026-11-27, lane/n4b): watch-mode polish from LLM play-test #1: Read more expands the caption itself, Resume plays
  on, the caption's place is pinned on the globe, a drama-strip jump captions and frames its story, the time left follows
  the real pace, Why sits in the context slot (`R` or `Esc` closes it), the chronicle holds still under the pointer,
  Factions keeps its rows with More panels open, the replay's side legend and skip button, Show me lets following resume.
- v5 (2026-11-27, lane/n1 surfacing; written as v4 in the lane, renumbered at the merge after n4b): eleven cards for the
  merged systems (finance, battles, beliefs, disasters, oaths, city-states, cold wars, merchant houses), a renowned general
  bringing the General card, Credit coming at a lower need, and the story director telling battles, eruptions, defaults,
  betrayals and bluffs.
- v6 (2026-11-27, lane/n3 throne slice; written as v4 in the lane, renumbered at the merge after n4b v4 and n1 v5): Rule a kingdom opens Dramatic; the seat dashboard ("Your throne": arms, medallions, ambition picker, 50-year odds, hazards with Why?, the realm's feed, reigns with share links); cards show the news since the last card, "Because you…" lines, named heirs, each option's risk and odds move; Crush is now "Garrison the town" (a real order); card keys are exclusive while a card is shown; reign-end summaries; Authority shows its number.
- v7 (2026-11-28, lane/n3b throne balance r2): Unify is won by war (you lead the realm to war, 8 towns taken in wars it declared, your share of the land held); Monument
  is a great work of your doing (begun within 60 years of the order that leads to it: a war, a faith, an idea or a crop you
  sought; not the capital's castle or palace, not a town's temple); the Overlord
  card warns when the overlord is about to take the realm whole (Keep paying / Defy / Defy, with an ally); the surfacing
  lane's options (Send relief, Reward the army, Recall the general, Offer terms…) say what follows and move the odds; a
  reign's share link keeps only that reign's choices; Keep an old great power alive is now seed 1's Uhulaun from 1080; and opens at its year; the ambition picker asks before it restarts
  the reign; on a phone the throne's tab opens with the first card; three new story arcs (the uncle on the throne, the
  child king, the provinces rise).
- v8 (2026-11-28, lane/n4d follow a realm): **Follow this realm** on a faction's detail in Factions, "or follow one
  realm" under Watch history unfold on the start page, `follow=realm:<id>` (and `realm:auto`) in the address; the realm
  chip on the timeline (× or `Esc` follows the whole world again); the realm's own smaller events as beats, "Meanwhile"
  notes for the world's greatest, the camera kept on the realm; the story passes to a successor when the realm ends;
  the chronicle's "Only <realm>" toggle; seated, Follow follows your own realm.
- v9 (2026-11-28, lane/n4c watch and battles; written as v8 in the lane, renumbered at the merge after n4d v8): battles are "decided by" the
  heaviest factor of the odds, the numbers included ("the defenders' numbers told, some 11,000 against 4,600 (about 2.4 to
  1)"), with "Also" and "Though" rows; a battle's Why? names its war, what decided it and the march; towns are named as said
  in the event's year everywhere (battle names too); `year=` follows the year shown while paused; `R` in the Why panel goes
  back to an open Factions; playback no longer stalls after an inline replay (no Space twice needed).
- v10 (2026-11-28, lane/n3c patronage; written as v8 in the lane, renumbered at the merge after n4d v8 and n4c v9): a new card, **A full treasury** (Patronage): **Commission a great temple / a victory
  monument / a great library / a market hall at <town>** or Retrench. The commissioned work is begun at once, costs the
  treasury, halts while the realm is at war and is given up on a default, a rising of its town or a civil war; the card shows
  the odds it is finished; the dashboard's feed shows it rising; a "Because you…" line tells its end. A work you commissioned
  counts for the Monument ambition. The masons ask for more twice on the way (Pay the masons / Retrench); a war may take them.
- v11 (2026-11-28, lane/n3d, written as v8 in the lane, renumbered at the merge after n4d v8, n4c v9 and n3c v10; fixes from AI play-test #2): a coup by a new house and a ruler fallen in battle come as cards
  (A new house seizes the throne; Fallen in battle); a town that rose and broke away comes as a Revolt card ("A town breaks
  away") and a feed line; a war your own court declares always comes (The war chest, naming a tributary as such, with the
  treasury as it stands); no After the battle card once the war is over; leaving routine business costs less Authority than
  leaving a grave matter; risk words on the succession card are one scale; a line says why the odds moved by 10 points or
  more; the breakaway hazard's Why? names the towns and the levers; decision 2 of 2 does not repeat the news; named heirs'
  deaths are news; epithets vary and "Child-king" needs a crowned minor; the dashboard is a column's width; the inspector says "By the throne's order" for your orders. Orders are dated the year
  after their card (by design, below). Also: Space twice if playback stalls; SwiftShader timings; seat names.
- v12 (2026-12-07, lane/r4, fixes from AI play-test #3): the masons' ask is its own card (**The masons ask for more:
  <town>**, badge "−0.75 yr revenue", or more from a rich treasury ("−1.5 yrs revenue"), the sum the text names, "the masons may ask once more" / "this is the masons' last ask"); the odds a work is
  finished say the years of work left and the yearly risk behind the figure; no odds read "100%" (">99%"); "Refuse the
  debts" and "Garrison the town" no longer begin with another order's words; Garrison the town and Fortify the capital are
  not offered where the walls are already up or the town has too few people; "Purge the old court" is told as the old
  house's friends broken (not "the general"); Move the court names the town; "The seat is lost" says how (conquered by X,
  submitted to X and absorbed, broke apart…); a disaster's Do nothing hint names its toll; Borrow in a war is for the war;
  the treasury card names its reason; the odds-why line credits what moved the odds the way they went; the richest realm's
  25 years start the year after the seat; reign summaries list every decision and an outcome for each; a great work's
  epithet only when it was finished in the reign; option lines wrap in full. Watch notes from the play-test: `Esc` while
  following a realm, auto-extension, Space and a focused button, the "Only <realm>" box, vassalage without a card (the
  Esc, Space and Only <realm> notes are superseded by v13, which fixes them).
- v13 (2026-12-07, lane/r3, fixes from AI play-test #3, watch/UI; written as v12 in the lane, renumbered at the merge after r4's v12): `Esc` closes the topmost thing only (a popup, the Why
  panel, a replay, a selection) and leaves a followed realm last; `Space` always plays or pauses unless you are typing
  (a focused button or chronicle row no longer takes it; rows open with `Enter`); the realm chip's × and the chronicle's
  **Only <realm>** toggle keep working while the history extends; Factions scrolls to the followed realm's card; "or follow
  one realm" picks the realm with the most people over its life and starts at its founding; a quiet stretch shows a ⏩
  notice; captions go 5 years after their own; the globe's town labels, the ring and landmark names use the name as said
  that year; hazard arrows only when the numbers differ.
- v14 (2026-12-07, lane/r1, written as v12 in the lane, renumbered at the merge after r4 v12 and r3 v13; fixes from AI play-test #3: the throne's hidden drama): the realm's big losses come as cards,
  whatever the gap since the last card: **We bow to an overlord: X** / **Tribute to a stronger realm: X** the year the realm
  becomes a vassal or tributary (Pay / Defy / Defy, with <the ally> as an ally); **The throne is seized: King X** when a
  usurper (of the same house or a new one) takes the throne after a ruler's death; **Provinces rise: <town>** when a province
  secedes or towns break away even inside the Revolt card's 40 years; **To be taken whole: X** when the realm is small enough
  to be swallowed by a neighbour of three times its people (it also comes for a fresh vassal, not only after 80 years). The
  plain Overlord card says what is true (a vassal since a year, the overlord at our gates or far; a tributary until a year).
  The feed tells when the realm bows, pays tribute, goes free or its tribute's term ends. "Defy, with an ally" names the ally,
  and its "Because you…" line says whether the ally came. "An ally calls" names the enemy and who began the war, and "Join the
  war on X". (Vassalage now comes as a card.)
- v15 (2026-12-07, lane/r2, written as v12 in the lane, renumbered at the merges after r4's v12, r3's v13 and r1's v14; throne war levers and balance, from AI play-test #3): **Strike on a card declares the war** the
  year the order is given (unless a truce or a bond forbids it by then); a War order given by hand in the Nudge panel is still
  only an urge. "A neighbour is weak" is checked every year past its cooldown (20 years, 10 with Unify first), and a new
  Opening, **A claim to press: <realm>**, comes when no neighbour is weak but one far smaller holds its border: Strike / Seek an
  ally / Stay out, its text saying how hard the war would be. The succession card comes less often (a contested succession,
  or an old ruler's in some doubt; at most every 35 years). Great works take longer, the masons ask three times (three quarters of a year of
  revenue or about a third of the treasury, whichever is more; the card says which ask it is) and a war takes them 3 times in
  10 a year. A regency, a disaster and an ally's call are told in other
  words the second time in a reign.
- v16 (2026-12-07, lane/r5 battle mechanics; written as v12 in the lane, renumbered at the merges after r4 v12, r3 v13, r1 v14, r2 v15): a new card, **A general too victorious** (Recall, with the recall switch):
  **Recall him** / **Let him finish**; the court left alone recalls him. Battles may turn mid-day: a relief comes up on a
  flank (a third block group in the replay, in the ally's colours, and a "relief" chip), or a wing goes over (its blocks
  change colour and face their old line); captions, chronicle lines, the summary and Why say so. The replay's blocks are
  in proportion to the armies (5,000 against 650 shows about 8 blocks to 1). "Decided by: fortune" when the victors had
  less than 15 chances in 100 before the day's luck. Commanders may have a temperament (bold, cautious, cunning, beloved),
  shown beside their name in the battle summary.
- v17 (2026-12-24, round 4, all seven lanes together; new controls on a phone only):
  - Battles (w5): the replay closes in on the armies as they advance, and stops on **the turning point** (told in a line
    across the field, played slowly, marked by a small arrow over the scrubber); a bar on top shows the men standing; terrain
    and weather are drawn on the field itself. A relief has a colour apart from both sides and a hatch, is counted, and is
    called by its realm everywhere ("the relief from Turelu"). Captains' temperaments stand in the summary, the chronicle,
    the side legend and Why. A defection names the two realms and who lost the day.
  - Watching (w6): captions stay up at 4× and 16× (they went after a third of a second), a followed story leaves no long
    stretch unsaid, a realm's great events and its end are always told; a link with `year=` past 2000 opens at that year, and
    `play=0` opens paused while following too; a reloaded throne link opens at its live card, the past reigns under
    **Reigns** in Your throne.
  - Card text (w4): the masons' card gives the sum its badge names; the war-chest card says whose word began the war (yours,
    or the court's after you left it to them); a calamity left to others says whom the survivors will thank.
  - Endings (w3): **how a war ended** is told whole at the top of "Since the last
    card" (won, lost, even or nothing won; the towns lost, won and won back by name; tribute or vassalage; who led, who fell;
    the dead; and the choice of yours it goes back to), on the dashboard's feed, in the reign's summary and on "The seat is
    lost". It is a report, never a card. **A common enemy: X** names the rival, and its button the friend. Following a realm,
    its turning points (a default, a throne seized, a civil war, the capital's fall, a bow to an overlord, a crown passing to
    another realm's ruler, its end) are always beats, told from its side; the hand-over says why ("The story passes to
    Soldelem, which inherited its crown"). Keep an old great power alive opens in the year its first card is the warning.
  - Odds (w2): the figure is now worded as what it always was,
    **"Odds of 50 years unshaken"** (no blow; a realm can be shaken and stand), and it is a calibrated estimate: a war, an open
    crisis or an order's cover counts for the years such things last, not for 50. An even war costs a fifth of the odds
    or so, not nine tenths; a crisis no longer raises them. The figures now run from about 5% to 75%, and most great realms read
    30-55%. The odds-why line names a crisis, a usurpation or a new war only as what a rise came in spite of.
  - Phone (w7): **phone layout only** (narrower than 700 px, or a phone on its side); a desktop is as
    before. The decision screen is one scrolling column: the options are full-width rows under each other, every word shown
    (the sideways carousel with Prev / Next is gone), "Do nothing" and **Show me** pinned at the foot; a tap in the first
    half second after it comes up chooses nothing. The timeline has two lines and **‹ ›** buttons that step the years. The view
    and the captions move up with the bottom sheet. Captions say "tap to read". A battle's replay is a sheet of its own.
    The Chronicle is the second tab. The menu (☰) also holds **Start page** and **Random**. The start page puts the ways to play first.
    The first 500 years are shown while the rest is simulated, and a first visit gets a short "what to tap" card.
  - Link version 4 (new worlds wrote `v=4` until v19). Its battles record the armies' whole musters (no more 5,000 and 15,000 again and
    again), and its thrones follow the war-honesty rules below; older links replay as they were.
  - War honesty (w1): every card with a war option says who that war would be fought
    against: the target's strength over yours, its overlord and allies who could come, and what they add up to; a side twice our
    strength or more reads "could be the end of the realm" and its risk is **grave**. An Opening is titled "A neighbour is weak" only when the
    neighbour and its friends together are weaker than you; otherwise **A neighbour with strong friends** or **A border left
    thin**. "Seek an ally" names the ally. In worlds of link version 4 also: no Opening, and no first card, offers a war likely to end the realm;
    on War is declared on us a neighbour of the enemy can be asked, and answers at once; and a new card, **A free town on our
    border** (March on the town / Stay out), gives a realm with no weak neighbour something to fight for.

- v18 (2026-12-24, lane/ts0 throne stories; link version 5 and later): **throne stories**, small dramas of the throne told
  over two to four cards years apart, each with an ending (section 6, "Throne stories"). First: the regent who won't let go.
- v19 (2026-12-24, merge of the throne stories; **link version 5**, new worlds write `v=5`): every story listed in section 6 is in
  play. A story's card stands in for an ordinary one: a routine matter (a rising already put down, the treasury's needs, spies'
  reports, new lands) that falls due soon after is left to the court, so there are about as many cards as before. A story told
  once in a seat waits longer before it comes again, and gives way to one not yet told. "The seat is lost" also tells how the
  stories still open that year ended. The free town's card says what is known of the town: its size beside your own towns,
  its walls, and what happened the last time you looked at it. **Risk** on March on the town follows the captains' chances, and on
  Fight on (War is declared on us) the enemy's strength. Leaving a rising in a very small town to others is "A small matter".
  The ambition line counts: years held, "3 of 8 towns won", years as the richest realm, thrones held.
- v20 (2026-12-24, display only: lanes Y1 and Y4, merge r6d; no history, card or option changes):
  - **Scenes** (y1): the great moment of your own wars since the last card (your ruler fallen, a capital taken, a battle or a
    war's end that mattered) is played before the card: the camera flies there, the battle's decisive minutes run, then a result
    screen says who won, what it cost, who fell, what changed on the map and **Your choice** behind it. **Skip** (or `Esc`) brings
    the card at once; a tap on the field goes to the result; **Continue** goes on. "Don't show scenes" on the result, the switch
    in Your throne, or `scenes=0` in the address turns them off. Until the turning point nothing on the screen tells the winner.
  - Watching the world from year 0 opens with a **prologue** (y4): the centuries before the first war in about 14 seconds and a few
    lines, then normal pace. **Next** skips a line, × ends it, **From year 0** (or `prologue=0`) plays every year.
    On a phone, watching opens with the sheet lowered to its grip: tap a tab or pull it up for the panels. The prologue tells a few
    more early lines while the years up to the first war are simulated. The tips come after the first war.
  - Following a realm, repeats of one kind are one running story: one is told and says how many there were.
  - Phone: tapping a realm in Factions opens its card at its name, **Take this throne** and **Follow this realm**. After
    **Show me** the other tabs work with the town still open.
  - A war's end is judged by what changed hands: won, won at a price, even, neither won nor lost, costs us more than it won,
    lost, nothing won.
  - **The reign of … ends**: the best moment first, the reign in a line, then a row for each choice and what came of it. The
    same choice with the same outcome is one row (×3), and smaller choices fold under "N smaller choices".
  - The odds may rise when a child inherits: the feared succession is over. The why-line says so.
  - **Since the last card** is short: at most four things, the most important first, none that the card or the scene has told (a war
    watched to its end is its headline). The row with your ambition's progress ends in **More**: tap it for the rest and for what
    the ambition asks. A bot reads all of it.
- v21 (2026-12-24, lanes Y2 and Y3; **link version 6** and later; an older link keeps its own cards and rules): **the first card of a
  throne asks what the reign is for** (What will this reign be for?), its count stands under the title of every card and in a chip
  over the map; **Your rival**: one neighbour with a name, a cause and a wish, who asks, raids, gathers armies and is remembered. A
  card's war that cannot be declared is no longer offered, and one that fails all the same is told on the next card. Options say
  what they can win and what they cost (**Gain**, **Price**), cards remember what you did before, and after a choice one line
  tells what people see and say that day. The rules that changed are in section 6.
- v22 (2026-12-24, lane/sn0, written as v20 and v21 in the lane; **link version 6** and later): **the shadow network**, a new seat: run an old merchant house's back
  rooms instead of a throne, with people, a hunt that closes in, exile and a way back (section 6b). Its officials are won one at a time (an
  approach); what you cannot afford is shown greyed with its price. It has no ambition card, no rival and no throne stories.
- v23 (2026-12-24, lane/z4, display only; no history, card or option changes): **watching is a few stories, not a list**. A dozen
  realms carry the world's story; a war is told from its start to its end before the next thread opens, and a realm you have
  met has its fall told. Under a caption's title one gold line says how it goes on from what you were told ("We last met Lirkan
  when it saw its ruler overthrown in 747", "So ends the war of 640, after 11 years"). The "Quiet years" notice is gone: a quiet stretch
  goes to look at something small and true (ships on a new crossing, a town grown, a border moved). New button on a caption:
  **Follow <realm>** (section 3). On a phone a caption you tapped open waits for you.
- v24 (2026-12-24, lane/sv; nothing in the simulation changes): **a throne game is kept** and **Continue** opens it, six **Thrones in trouble**
  with a goal and a number of years, and **Today's throne**, the same for everybody on a date (the last section, "Coming back").
- v25 (2026-12-24, lane/z1, written as v23 in the lane; **link version 7**; an older link keeps its own cards and rules): **a war of yours can be steered**: when it turns, a card says how it
  stands and asks what to do (section 6, "Your war, in the middle of it"). It takes the place of After the battle and of the war chest's unpaid soldiers. A war you
  could start tells the captains' count of what stands at both borders, and its risk word follows that count, not the size of the army; War is declared on us tells the yearly chance
  that our capital falls. The war that ends your rival, and a battle for the throne itself, have a scene (all links).
- v26 (2026-12-24, lane/z3, written as v23 in the lane; **link version 7** and later; an older network link keeps its own cards and rules): **the network's first years** have a shape of their own:
  what the house is for, someone at the door, a season at court that asks several officials at once, three ways that each suit other people, and a purse that is hard
  to hide (section 6b, "The first years").
- v27 (2026-12-25, lane/z2, written as v24 in the lane; **link version 7**; an older link keeps its own rules): **the chest and Authority bind** (section 6, "What binds a crown"):
  the lords cost more each time, Authority moves with what happens and decides whether orders are carried out, a loan has a day on it, and the
  lords can swear a league and take the throne. Heirs are spoken well or ill of. All links: **the card is short**, the rest under **Details**.
- v28 (2026-12-25, merge v7, after AI play-test #7; link version 7): the **Chest** meter says what is owed ("Chest 2.8 yr, owes 4.0") and what moved it since the last card ("war −2.1, interest −0.4");
  a war's badge says what it takes from the chest a year; War is declared on us gives the chances to win and to lose by it. Your court starts **no war unasked** unless Authority is under 60, when the lords
  may march without you (the news says so); an ally's war you are sworn into is told as such. A gamble of yours is answered first on the next card. A story's gold the chest does not hold is shown greyed.
- v29 (2026-12-25, lane/z3, after AI play-test 7; link version 7): **the network**: the season's options say what exposure becomes when they agree as well as when they refuse; three asked at once compare
  notes and are less likely; a season waits its turn, and keeps its price; pairs you cannot pay for are shown greyed; a realm that changes size is told, with what it costs; an empty chair your hold hangs on is a
  grave matter, and the elders try to fill it; stories at the door go on after a realm is yours, and are told otherwise in another game; Behind the throne offers what goes on in the realm.
- v30 (2026-12-25, lane/z1b; version 7): the numbers of a war mean what they say. Before a war, and when one is declared on you: the chance that you **win more towns than you lose**
  (for good, when it is over, with the wars its friends bring), that you lose more than you win, and in how many of ten neither side gains; the danger to the capital is told in a word (some, a real, a great, every danger): that it falls **before the war is
  over**. A captain's temperament and hired men now change a war, and the option says by how much.
- v31 (2026-12-25, lane/v8b, display only, after AI play-test #8; no history, card or option changes): **Give the army to X** and **Hire soldiers** say the chance of **the next battle** with them and without
  (that one battle, by the plain count: nothing is promised of the war). A town that joins or leaves the count of Lord of the whole land is named. A house that loses the throne is told so. A war won on lost
  fields says by what. The chest says when five years' tolls came in at once, and Press on says when the court will borrow. The odds give their reason beside the figure when they move by 5 points. An arrest that
  can cost the throne is **grave** on every card.
- v32 (2026-12-25, lane/v8c, display only; no history, card or option changes): **shorter cards**, in the network too. Each thing is said once at first sight: a price that is only the badge's sum
  stands on the badge, a rival's chance to march on the answer that waits for it, the odds of an option as "50-year odds: 42% → 36%", the greatest thing that moved the chest. The whole text is under **Details ▾**,
  which a network's card now has as well (what the informer says of the throne, what each official costs, how a season at court works).
- v33 (2026-12-25, lane/v8a; **link version 8**; an older link keeps its own cards and rules): **every war of yours that lasts over a year** gets a card of
  its own while it runs; past a year of revenue the treasury borrows for a war only on your word (**Borrow** on the war's card); a rival asks for one town twice at most, then looks at another or arms; your own towns taken back are no conquest; a realm ruled from behind the throne asks **other things** as
  its state changes (section 6b); the stories at the door are worded by the world and the kind of house; a cold war's crisis starts no war of yours unasked while Authority is 60 or more. All links:
  leaving in a year with two matters keeps the first answer, and Continue comes back to the second.
- v34 (2026-12-25, lane/hud9, display only): the odds say two things, on the card and in Your throne: **"50 years: 41% unshaken, 95% still standing"**: unshaken is no blow at all (section 6's list); **still standing** is that you hold the throne at the end, whatever shook it (it is lost when the realm ends with no throne left to your house, or the lords' league takes it). An option's "Unshaken: 42% → 36%" moves the first.
- v35 (2026-12-25, lane/v9a; **link version 9**; an older link keeps its own cards and rules): **quiet years**. When some eight years have passed without a card, the court brings what concerns the realm most just then (Tidings),
  and silver nobody has a use for is asked about after six. Leaving such a card costs no Authority. A realm in danger already is told so on the card, and is offered only what helps it. See "Quiet years" below.
- v36 (2026-12-25, lane/v10house; **link version 10**; an older link keeps its own cards and rules): **the network** may be **a great noble house** of the realm, where it has one, with cards and ways of its own;
  **a hidden order lives on belief**, which thins as it grows and as its chest fills (section 6b). A merchant house plays as it did.
- v37 (2026-12-25, lane/v10odds; **link version 10**; an older link keeps its own numbers): **one reckoning for all your wars**. Every card of a war gives the same two chances: that you **end with more towns than today**, and
  with fewer, when you are at war with nobody. A strike says the chance if the target's friends stay out and if one of them comes, and names a third realm that may well use the moment. War is declared on us counts your other wars
  too and names them ("The war with Lothitri counted too, about 3 chances in 10…"), and says so when the enemy comes for a realm you struck. In a war under way each answer that changes the fighting (a captain, hired
  men, the line) ends with what it does to the whole ("In the end: more towns 5 in 10, not 4; fewer 2"), also when that is nothing.
- v38 (2026-12-25, lane/words10): words only. Beside every chance of a war stands why ("For us: ... Against us: ..."): the walls, the road, the other wars,
  the wear, the armies. The strength of an enemy is what our spies say; the chances know the true armies, and the card says so where the two part. In a war
  that has won towns the chances count from now, not from its first day. A friend of the enemy who is also our sworn ally is named so, and our strongest
  ally is mentioned when a war is declared on us. The figure for five years' tolls is what the court left of them.
- v39 (2026-12-25, lane/v11; **link version 11**; an older link keeps its own cards, goals and rules): **ambitions that move**: when the count has stood still for some eight years a card says why and offers what would move it; the goals
  are measured against your realm and its neighbours. **No war of yours ends without a card** (what was won and lost, what it was fought for, the last thing to settle). War answers that would change nothing are not offered, and an enemy's strength on a war card is now the true one, which the chances read (it was what our spies believed). A ducal house's
  married cousin writes each time about another matter. See "An ambition that stands still" and "A war is over" below.

## 1. Starting a world

- **The start page** shows only at the bare URL, or with `intro=1` (main.ts `showLanding`). It has a seed field (with a dice
  for a random seed), a years field (200 to 6000; landing.ts YEARS_MIN/MAX) and **Start**. "Choose where peoples begin" plants
  hearths (written as `c=`). Any other URL parameter opens the app directly.
- **Play paths** (ui/onboardPolicy.ts PLAY_PATHS): the start page offers these ways in. **Watch history unfold** (the
  primary button; `Enter` in a field picks it) starts the world with Follow the story on. **Rule a kingdom** opens the
  curated throne (v22: seed 3's Seimilas, `seat=polity:1:700`; seed 61343's `polity:0:700` before) in **Dramatic**, unless you picked a preset on the page first (main.ts
  onPath, lane N3). **Keep an old great power alive** (lane N3) opens the second curated throne: lane N3b, seed 1's Uhulaun
  from 1094 (`seed=1&seat=polity:1:1094`, Dramatic; 1080 before v17), a realm of nearly six centuries, a vassal whose overlord is about to
  take it whole: its first card is the warning (onboardPolicy.ts OLD_POWER_START; seed 7's Thotakor from 995 no longer
  lives to its year since the battles merge). **Run a secret network** (v22) opens the shadow network's curated start, seed 2024's Luta
  from 1000 (`seed=2024&seat=network:8:1000`, Realistic; section 6b). **Explore freely** starts the world with
  Follow off: you turn the globe yourself while history plays.
- **Direct links:** `?seed=42` opens seed 42; `years=` sets the history's length (default 2000); `year=N` starts the
  timeline at year N; `play=0` starts paused; `lang=1` turns on language drift. New worlds started from the page write
  `lang=1`, so a link without it gets the older names.
  A `year=` past the history's end (lane W6): the first 2000 years show, the strip says "Simulating on to the link's year N…",
  and the view goes to year N once it is there; `play=0` opens it paused, `follow=` starts then.
- **Presets** (src/sim/history/presets.ts): the start page has a **History** toggle, **Realistic** (the default: battles,
  disasters, debts and grudges, tuned against real history) or **Dramatic** (everything on: merchant houses, cold wars,
  absentee rulers and city-states too). The preset is part of the world, like the seed: the same seed under another preset
  is another history. The bot harness takes `--preset`.
- **Throne link:** the curated seat world is seed 61343, `seat=polity:0:700`, with the chosen preset: you rule a realm from
  year 700 and decisions come to you as cards. With the play paths shown, **Rule a kingdom** is the way to it (the separate
  "Or take a throne" link is hidden then).
- **URL keys for presets:** new worlds write `v=7`; a `v=2` to `v=6` link keeps the rules and the history it was shared with. A link without `v` is an old
  link and replays with every newer system off (preset `off`), so old share and seat links keep their history. With `v=2` or later,
  no `preset=` means realistic; `preset=dramatic` or `preset=off` pick the others. Each switch can be overridden over the
  preset with `<key>=1` or `<key>=0`: `oaths`, `balance`, `arms`, `families`, `finance`, `society`, `beliefs`, `barriers`,
  `disasters`, `battles`, `coldWars`, `warRestraint`, `absentee`, `causes`, `governments` (for example
  `preset=dramatic&battles=0` is the dramatic world without battles).
- **On a phone** the first 500 years play as soon as they are told ("Telling the first centuries", with the year reached);
  "Extending to year 2000…" shows on the timeline while the rest comes, and the slider then runs to 2000. A link to a realm, a
  town, a comparison or a later year waits for the whole history (onboardPolicy.ts firstRunYears).
- **Loading:** the bar reads "Simulating…" and then "Drawing the map…". The first ~20 years play at the intro rate of 20
  years a second (timeline.ts INTRO_YEARS_PER_SECOND); after that, 1× is 20/3 ≈ 6.7 years a second.

## 2. Looking at the world

- **Rotate and zoom:** drag the globe to turn it and use the wheel or a pinch to zoom (three.js OrbitControls, main.ts).
  `M` switches between the globe and a flat map (Equal Earth). URL: `lon=`, `lat=`, `az=` in degrees and `dist=` (camera
  distance; the planet's radius is 1, default 3.25).
- **Frame land, not ocean.** At the start the camera faces a default longitude, often over ocean, and the early settlements
  are tiny dots. To frame a realm, open **Factions** (`R`), click a realm, and click its capital's name in the detail; the
  camera flies there. Clicking a town on the globe selects it too. `select=<settlement id>` and `polity=<id>` select from the
  URL. On a decision card, **Show me** flies to the card's place.
- **Sun and daylight:** `S` opens "Sun and quality". Its sun modes (render/sun.ts) are:
  - **Fixed** (default): the planet turns under a fixed sun, so the place you look at may be on the night side.
  - **Follow**: the sun sits behind the camera, so whatever you look at is lit.
  - **Daylight**: daylight everywhere; city lights are hidden.

  Pick **Follow** to keep the realm lit: the story camera does not take the sun into account. URL: `sun=fixed|follow|full`,
  and `sunlon=` and `sunlat=` for the fixed sun. Shift-drag or right-drag moves the sun on the globe.
- **Views:** `V` and `Shift+V` step through the map views (terrain, factions, population and others). `L` shows the layers.
  `view=factions` in the URL shows the realms' colours.

## 3. Following the story

- **Follow the story:** press `H`, use the Follow button on the timeline bar, or add `follow=1` (ui/story/storyView.ts).
  The director flies the camera to the great events (beats), slows playback at each one and shows a caption card with
  Read more, Why? and Next. **Read more** expands the caption itself with the subject's saga where it tells this moment
  (the story waits while you read; **Less**, Next or × goes on), with a link to the whole saga in Sagas. The caption's
  place is marked on the globe with a ring and its name. **On a first visit it is on by default** (ui/onboardPolicy.ts followByDefault): unless the
  address has `follow=0`, or opens somewhere particular (`seat`, `cmp`, `fly`, `select`, `polity`, `year`, `lon` or `lat`).
  Later visits start with it off. While following, quiet stretches fast-forward (⏩ and "~N min" beside Follow: the story
  time left at this speed, scaled by how fast the story has really gone on this device, so it counts down as it plays).
  Any camera move of yours (drag, zoom, a panel's fly-to) pauses following: the **Following paused · Resume** chip
  appears, and **Resume** follows again and plays on if the timeline was paused. With
  Follow on, story notices show too; without it, "Story notices" in the layers toggles them. A quiet stretch (some
  5 seconds or more with no caption) goes to look at something small and true instead, with one line saying what it is ("Ships
  begin to sail between Lirka and Nawalan"; ui/story/glance.ts); **Go** stays there. Story notices are of the realms the story is about. A caption goes once the year shown runs 5 years past its own (not while you read it).
  **How often** (lane W6, ui/story/watchPace.ts): playback slows on the way in to a beat and holds its year for 6 seconds
  (4 at 16×). At each speed the wait for the next caption has a limit, filled with the best smaller event there is: for a
  realm about 20 years at ¼×, 60 at 1×, 100 at 4× and 240 at 16×; for the world 25, 80, 160 and 400. Early centuries with
  nothing on record can still run longer. Small news (a flood that took 1%, a renowned cloth, a skirmish) is told only when
  a stretch has nothing else.
- **Threads** (lane Z4, ui/story/threads.ts): the world's story keeps to a few realms, tells a war's start, turn and end, and a
  realm's fall. The gold line under a caption's title ties it to what you were told before, or says who a new realm is. A war
  with a single caption has its outcome said in a notice when its last year comes, never at its start.
- **Follow <realm>** on a caption keeps to that realm for some 150 years, its smaller events too, and to the end of the war the
  caption told of; then the whole world comes back by itself, with a notice whose **Go** follows the realm on. The × on the
  realm's chip (or Esc) goes back at once. On a phone: tap the caption (the story waits while it is open), then the button. Not shown while you hold a throne.
- **Captions** also have **Share** (a link with `year=` and `follow=1`) and, on battle beats, **Watch the battle** (the 2D
  replay). On a phone, swipe a caption sideways: left is Next, right closes it.
- **Inline battle replays:** while following, the top three battles replay inline; the timeline pauses and resumes after.
- **What decided a battle** (lane n5, no new control): battle captions and chronicle lines name the deciding factor ("the
  defenders held the ford", "fog gave the attackers surprise", "snow broke the attack", "hunger thinned the ranks"); the
  replay draws the day's weather (rain, snow, fog, heat), terrain cues (rivers, the ford, woods, high ground, walls, the shore,
  mud) and a legend (Ground, Weather, Decided by, Also, Though); the battle context panel opens with a summary table. Lane
  N4c: "Decided by" is the heaviest term of the odds, the armies' numbers among them (a side with 2.4 times the men or more
  is decided by its numbers, not its captain); the Ground row says when the field sloped toward one side; the side colours
  always tell apart; the end counter subtracts the losses; a battle's **Why?** gives its war, the deciding factor and the march.
  Lane R5 (behind its switches): a battle can turn mid-day, **a relief comes up** beside one side (a third group of blocks
  marches in from the flank in the ally's colours; the side legend adds "(relief)") or **a wing goes over** (some blocks of
  one side change colour and turn on their old line; the phase line says so); "Decided by" then names the turn. When the
  victors had little chance before the day's luck, "Decided by" says **fortune**, with the chance. The blocks are in
  proportion to the men. In Dramatic worlds the captains have temperaments ("the bold Padun", "Chulum, beloved of his men"):
  the summary, the chronicle, the replay's side legend and Why? name them, and a **Captains** line says what it did (the bold
  held on too long, the cautious chose the ground, the cunning laid the surprise) where the record bears it out.
  Lane W5: the bar over the field is the men standing on each side; every replay has one **turning point** (the relief or the
  defection that decided the day, else a flank turned, else the break), slowed, ringed and named across the field, with a
  small arrow over the scrubber where it falls (no motion under "reduce motion"). The relief's blocks are hatched and in a
  colour apart from both sides; the counter reads "4,450 against 2,200 and 260 of the relief still standing"; Why? tells of a
  relief or a defection even when it came to nothing. "Had the numbers" is said of the side that lost, "numbers told" of the
  side that won.
- **Drama strip:** the strip above the timeline slider shows the story's peaks (ui/story/dramaStrip.ts). Click a peak to
  jump there: playback pauses, following lets go, and the strongest story at the peak gets a caption, a pin and a
  camera flight. **Resume** (or Space and a moment's wait) goes on from there.
- The beats are the ticks on the timeline. The director does not frame for daylight, so set Sun to Follow (§2).
- **Follow this realm** (lane N4d, ui/story/realmFollow.ts): the faction detail in Factions has a **Follow this realm**
  button (living realms); the start page has **or follow one realm** under Watch history unfold (the realm with the most
  people over its life, people summed over its years: a long-lived great power; the view goes to its founding year); the address `follow=realm:<id>` (or `follow=realm:auto`) opens with it. Follow
  then tells that realm's own story, smaller events included: its rulers' accessions and deaths, heirs, marriages,
  revolts, towns founded, grown and lost, buildings and landmarks, ideas and faith, battles of any size, debts, plagues,
  floods and quakes in its towns, merchant houses and charters. The world's greatest events elsewhere come now and then as
  a **Meanwhile** caption, without a flight. The camera stays on the realm (its capital, or the event's town, in daylight);
  quiet stretches fast-forward more gently (2.5×). The timeline shows a **realm chip** with the realm's name: its **×**,
  or `Esc` once nothing else is open (Esc first closes a popup, the Why panel, a replay or a selected town; the realm's
  own card in Factions stays), follows the whole world again. A throne seized, a default, a civil war, a partition, a bow to
  an overlord, the capital lost and the realm's end are told at every speed. When the realm ends, that is told first; once its
  caption has shown the story passes to its successor (the conqueror, the crown that inherited or absorbed it, the state that
  holds its old capital, or its largest heir), and the chip says so and why ("The story passes to X, which inherited its
  crown"); with none, Follow goes
  back to the world. While following a realm the chronicle lists only its entries (**Only <realm>** above the list; untick
  it for the whole world: your choice stands until another realm is followed), Factions shows the realm's card (the panel
  scrolls to it, below the list; any other row can still be clicked), and the drama strip shows the realm's own peaks. Share links
  keep `follow=realm:<id>`. **Seated**, Follow follows your own realm (and the realm the seat holds next) unless you chose
  another or pressed ×. Without it, selecting a faction only gives its stories a focus bonus in the world's story.

## 4. Panels

The right column shows the Chronicle, View and one **context panel**: Factions, or Why while it is open, or the story's
battle. The other panels sit under **More panels (n)** (click it to show them; "Fewer panels" hides them again), and empty
panels are hidden. On a phone the sheet's tabs put the context panel first, then the
Chronicle, and hide empty tabs; raising the sheet moves the globe's centre and the captions up with it (at full height the captions wait).

Each panel's key opens and closes it (ui/shortcuts.ts registry; `?` lists all keys):
- `C` **Chronicle**: notable events up to the year shown, newest first. While the pointer is over the list (or a row has
  the focus) the rows hold still, so a click lands on the line you aimed at; the new lines come in when the pointer leaves.
  A focused row opens with `Enter` (`Space` stays play / pause). Your choices on the throne appear here in hedged
  words ("is said to…").
- `R` **Factions**: the realms alive in the year shown, largest first. A realm's detail shows its ruler, wars, grudges and
  oaths (the grudges, balance and arms lines live here), and **Take this throne**.
- **Why**: opened from a chronicle entry's or a caption's "Why?" link (`why=event:<id>`). It shows the causes, each with its
  tier, and "What came of it?". It takes the context slot near the top of the column (Factions steps aside); `Esc`, `R`
  or its × closes it and brings Factions back.
- `P` peoples, `F` faiths, `D` sickness, `G` goods and trade, `I` ideas, `N` species, `U` cities, `T` leisure travel, `A`
  sagas, `B` the library, `O` Nudge (orders for watch mode), `W` What if (`[` / `]` move its swipe divider), `K` the unexplored world, `J` credits, `S` sun and
  quality, `L` layers, `?` help.
- `.` replays the latest battle (at the selected town, if it saw one); `Esc` closes the replay. The replay names the sides
  by colour above the field; ⏭ skips the clash to the break (pressed again, to the end). `Y` or a double-click flies
  down into a town (the city view: `Q`/`E` turn, `Z`/`X` lower or raise the view, `+`/`−` move closer or further, `Esc`
  returns to the globe).

## 5. Time and speed

- `Space` plays or pauses, whatever has the focus (a button, a checkbox, a chronicle row), unless you are typing in a field;
  at the end of the history it simulates further. `Enter` presses the focused button.
- **The history extends itself**: as playback nears the end of the history it asks for the next 500 years (up to year
  6000; historyYears.ts): "Extending to year 2500…" shows under the timeline, and the "~N min" estimate jumps. It is not a
  stall, and a realm you follow may run on for centuries. `←`/`→` step one snapshot, `Shift+←`/`→` ten,
  and `Home`/`End` go to the first or last year.
- On a phone: **‹ ›** beside the year step one snapshot (and pause), one button cycles the speeds, the eye is Follow.
- `1`–`4` set the speed to ¼×, 1×, 4× or 16× (timeline.ts SPEEDS); the speed buttons on the bar do the same. 1× is 6.7
  years a second. In throne mode the timeline plays up to each pause, so 16× shortens the waits between cards.

## 6. Throne mode (the seat)

- **Entering:** in Factions, select a living realm and click **Take this throne**. The button appears only when the realm
  exists and is alive in the year shown (politiesPanel.ts), and you rule from that year. Or use a link:
  `seat=<kind>:<id>:<from>[:amb=a.b]` (contract.ts encodeSeat), where `kind` is `polity`, `house` or `people`, for example
  `?seed=42&lang=1&seat=polity:2:700`.
- **Finding a seat alive at a year:** open `?seed=S&year=Y&play=0` and press `R`. The list is that year's living realms,
  largest first, and the top one is a safe choice. A `seat=` id that is dead at `from` gives a seat that is lost at once.
- **Ambitions:** `amb=` takes AmbitionKind numbers: 0 endure 300 years, 1 unify the land by war (lane N3b: lead the realm to
  war yourself at least once (Strike, Fight on, Join the war, Avenge it or Call the bluff chosen on a card, not left to the
  court), take 8 towns in wars the realm declared since the seat's year (lane W1: free towns taken by a march count), and hold your share of the landmass's people, vassals' and tributaries' counting, at
  most 10 points below your share at the start (or below 60%), 10 years running, with 5 towns of your own), 2 a faith of the
  realm, 3 the richest realm for 25 years running (counted from the year after the seat's year: lane R4), 4 two crowns at once, 5 a great monument of your doing (lane N3b: a great landmark begun and finished by the realm while
  you hold the seat, within 60 years of your order that leads to it (chosen by you, not left to the court): lane N3c, a great work you
  commissioned on the "A full treasury" card; a victory monument after a war you ordered (Strike,
  Join the war, Avenge it, Call the bluff), a great temple or monastery after you embraced a faith, a library, market hall
  or guildhall after you sought an idea or took up a crop; the castle, palace, a mausoleum or a town's temple do not
  count, they come whatever you do). The **first** ambition is
  the reign's: the dashboard shows how it stands, and with Unify first the "A neighbour is weak" card comes more often (every
  10 years instead of 20; seat/watch.ts coolOf). Otherwise they are judged only. **Picker:** the dashboard's "Change
  ambition…" list; choosing another one asks first, then restarts the reign from its first year (the address keeps the
  seat, drops `o=` and `year=`).
- **The loop:** "Reaching your reign…" plays the years up to `from`. The timeline then plays on and pauses at each year
  with decisions, and the decision screen shows. Your choices go into the address as `o=`, so reloading the link replays the
  same reign to its last pause and opens there, at the live card (lane W6: the reigns that ended on the way are not told one by
  one; **Past reigns** on that first card shows them, under **Reigns** in Your throne, the older ones under **Earlier
  reigns**; **Back to the decision** returns). "The seat is lost" ends the reign; "Watch on" continues as a spectator.
  - **Orders are dated the year after their card** (`o=702:choice:…` for a card of 701): the watcher reads the year's events
    after that year has run, so what you choose acts from the next year (seat/watch.ts; contract decisionOrders). This is
    by design; old links decode as before.
  - Reign summaries ("The reign of … ends") queue at the next pause, before its first card. Some blows reach you only
    there or in the feed: when a pause is years away, check **Your realm** on the dashboard.
  - If playback seems stalled (the play icon shows but the year does not move, no card), press `Space` twice (or click
    the timeline's play button: a focused button takes `Space`, §5).
  - On a machine without a GPU (SwiftShader, headless Chrome) the first card can take minutes of wall time to come; wait for
    `.seat-screen` to appear rather than for a fixed time.
- **The decision screen** (ui/seat/decisionCard.ts, cardModel.ts):
  - Title and year ("Revolt: Riaku", "705 · decision 1 of 2"), a short situation, and the **Authority** meter, with its
    number ("Authority 72") and what leaving this matter costs now ("leaving it: −8 now", under Details; the court’s button says it too: what the next year takes; it then
    recovers a fiftieth of what is lost each year and a tenth with each decision you take, so the next card may read a
    little higher than 72 − 8).
  - **Since the last card** (a gold-edged box, lane N3 ui/seat/throne/callbacks.ts): the realm's news (who died and how, who
    takes the throne, aged what, "known as Aru before the crown"), **how each war that ended came out** first of all (lane W3, throne/warEnd.ts: "The war with
    Kiwuna is lost (881–888, 7 years). Dengi and Laiku are lost to them. … It began when you chose to strike in 880."), **"Because you…"** lines that tell what came of
    your earlier choices (a match made or refused, an heir crowned or dead first, walls raised, peace made), your ambition
    (v20: the first four at most; **More** opens the rest),
    and the **odds of 50 years unshaken** (no overthrow, contested succession, default, a quarter of the realm lost to
    risings, or a war lost badly; lane W2) with ▲/▼ since the last card. When the odds moved by 10 points or more, a
    line says which hazard moved them most, the way they went ("Why the odds fell (75% → 42%): mostly the chance of a
    contested succession (the ruler is 61)"; "Why the odds rose (31% → 69%): mostly a contested succession less near (the
    ruler is 12, with years ahead)"). Bad news is never the reason of a rise (lane W2): "Why the odds rose (22% → 41%), in
    spite of the crisis at court: mostly a contested succession less near (the ruler is 30)". Odds never read "100%": a
    near-certainty reads ">99%" (lane R4).
    The second card of a year ("decision 2 of 2") does not repeat this box: the first card has it.
  - 2–4 option cards (lane R4: Fortify the capital and Garrison the town are left out when they could do nothing: the
    town's walls are already up, or it has too few people for walls, under 400, a capital under 240; the keys `1`–`4`
    number the cards shown). Each has a corner badge (what it costs or risks: War, Terms, Tribute, Heir, −15% gold, Debt, Unrest,
    Walls, Ports, Settlers…), a name, a type tag (War, Diplomacy, Court, Coin, Faith, Works, Discovery), a line of
    consequence (the order's effect and what likely follows; it wraps in full, lane R4: no "…"), **Risk: low / some / high / grave** (the court's risk table),
    and, where the option scales a hazard by a known factor (Placate, Purge, naming an heir, suing for peace), **"Unshaken: 42% → 47%"**. On the succession card the risk words are one scale (lane N3d): naming the law's own
    heir is low (fewer contest it), "Let the law decide" is some ("Odds …: 46%, unchanged"), naming another is high.
  - On a phone the cards are rows, one under the other (two by two on its side): scroll for the rest, tap one to choose; a tap
    in the first half second after the screen comes up is ignored (lane W7).
  - Keys `1`–`4` pick the cards in order. While a card is shown the number keys belong to it: they do not change the
    playback speed (lane N3; before, `1`–`4` also set ¼×–16×). **Show me** lifts the screen and flies to the place; the pill
    "Back to the decision" (or `Esc`) brings it back. If you were following the story, following resumes once the card is
    answered (n4b: historyView.peek).
  - A **Wait** badge marks the option that gives no order. Its line now says what that means ("Nothing is done: the crisis
    runs its course"; "No one is named: the law's heir, Aru (son, 19), succeeds unless the lords contest it").
- **Defer** ("Do nothing — let <body> decide", or `Esc`): the deciding body takes the option a cautious court would. The
  button names it ("They would choose: …"). The body can be your court, the elders, the regent's council (only while the
  ruler is a minor), the league's council or the family (decider.ts). The button's hint says how grave the matter is
  ("Routine business", "A grave matter"; lane R4: a disaster by its toll, "A calamity (some 3,400 dead, 4 towns struck)")
  and what leaving it costs ("little authority is lost", or the blame falls on them; after a calamity, "the survivors will thank those who acted, not you"). Each deferral lowers Authority by
  (0.2 + 0.4 × divisiveness) / 5 (lane N3d: SEAT.deferMin, deferSpan, deferCost, deferFull): about 5 for routine business
  (a new idea or crop, a match), about 11 for a grave matter (a crisis, the succession, a faith), whose blame then falls on
  the body. The "Because you left it to …" lines name the body that decided (the regent's council, not always the court). Each
  decision you take yourself restores some. At low Authority the body rules in all
  but name: only urgent cards come (war on us, a crisis, plague, a battle, a default, a disaster, an ally's call, a betrayal, a city breaking free), the throne is less safe and successions are more contested. A Crisis card may then
  offer **Reclaim power**, which is risky.
- **Card kinds** (contract.ts DecisionKind) and their options:
  - War declared on us: Fight on / Sue for peace / Offer tribute / Seek an ally. Lane W1: the text says how strong the enemy is.
    **Seek an ally: X** comes when a realm that borders the enemy, is free to march and fears or hates it could be asked (link
    version 4); your envoys get the answer at once: X takes the field beside you, or refuses. The option says how likely it
    is ("They will likely come", "They may well come", "It is a long shot"). In older links it comes only against a sworn
    rival of the enemy and may come too late for this war (the option says so).
  - A neighbour is weak (Opening): Strike / Stay out / Offer a match. It comes when a neighbour is in turmoil, or (lane N3;
    lane R2: checked every year once 20 years have passed since the last, 10 with Unify first) when a neighbour at peace with
    us is clearly weaker at the border. **Strike** declares the war the year the order is given (lane R2, orders/strike.ts:
    any card's war option, also Join the war, Avenge it, Call the bluff), unless a truce or a bond forbids it by then; the
    enemy's allies and protectors may join it.
    Lane W1 (seat/foes.ts, throne/warWords.ts): the Strike line names them: "East Gufal is about a third of our strength. Slozios,
    its ally, 1.5× our strength, may come to its aid. Together they would be 1.8× our strength." Strength is as your court believes
    it (the dashboard's figure); a secret pact is not known. **Read it before you strike**: "could be lost" (a side 1.2 times
    ours) and "could be the end of the realm" (twice, or a realm of about our strength or more whose towns stand next to our capital: risk grave) are meant. When the neighbour and its friends are together the
    stronger, the card is titled **A neighbour with strong friends: X** (its allies are the danger) or **A border left thin: X**
    (its own army is the larger, but little of it stands here). From link version 4 a war that would likely cost you
    the capital is not offered as an Opening at all; other cards (a breakaway, spies caught, an ally's call) may still offer one, and say so.
  - **A free town on our border: X** (FreeTown; lane W1, seat/levers.ts, link version 4): no neighbour gives an opening, the realm is at peace and not worn
    out, and a town of 150 people or more that no realm rules stands at your border: **March on the town** / Stay out. The levies
    march the year the order is given; the option tells the captains' reckoning ("about 4 chances in 10"). If it falls, the town is
    yours (and counts for Unify); if not, men are lost and the realm is worn for some years. At most every 40 years (20 with Unify
    first). The same option comes on **A town breaks away** and **Provinces rise** when the lost town governs itself.
  - **A claim to press: <realm>** (Opening; lane R2, seat/levers.ts): no neighbour is weak, but one with at most two thirds
    of our people holds its border with at least about half our strength there, and the realm is at peace and not worn out:
    Strike / Seek an ally (against it, when one is known) / Stay out. The text says how hard the war would be ("could be won,
    but not quickly", "could be lost", "outnumbered about two to one … might be lost").
  - Succession (Heir): Name Aru (son, 23) heir[, the law's choice] / Name … / Let the law decide. Heirs have names (made
    from the house's names; a ruler crowned under another name is "Aru, crowned as Tika"). No heir under 3 is offered by
    name. Lane R2: it comes only when the succession may well be contested (the lords' doubt high), or the ruler is 60 or
    more and it is at least in some doubt, and at most every 35 years. The card comes once a reign as a rule, but **it can come twice in one reign**: again when the heir it named as the
    law's has died, or the law now picks another. A named heir's death is news ("Yeler died before the crown passed").
  - Lane R1: **The throne is seized: King X** (a usurper took the throne the year your ruler died, of the same house or a new
    one; the coup card covers a ruler deposed or overthrown): Placate them / Purge the old court / Endure. It comes whatever
    the gap since the last card.
  - A crisis at court (Crisis): Placate them / Crush the pretender / Endure / Reclaim power. Its text says the cause (a
    disputed succession, naming who took the throne and how, or a regency for a child); the same crisis does not come again
    within 20 years.
  - Lane N3d, two more Crisis cards, which come whatever the gap since the last card:
    - **A new house seizes the throne: <name>** (a coup: your ruler deposed or overthrown by a usurper of a new house):
      Placate them / Purge the old court (a Purge order: no new coup while it holds, the army weaker) / Endure. Lane R4:
      the callback, the chronicle and the inspector tell the purge as the old house's friends at court broken.
    - **Fallen in battle: King X** (your ruler died in a war; a child "was killed in the fighting"): Sue for peace (with the
      strongest enemy at war) / Placate them / Fight on (Endure when the war is over).
  - Alliance made: Honour it / Renounce it
  - Alliance sought (**A common enemy: X**, lane W3: X is the rival that threatens you both): Seek an alliance with <the friend> / Decline
  - Overlord: Pay / Defy. **Becoming a vassal or tributary can come with no card** (play-test #3: "Tidu bows to Rise" in
    the chronicle only; the first Overlord card came two years later); read the chronicle with **Only <realm>** and the
    dashboard's feed. The absorption warning below needs most of 80 years of vassalage: a small realm (a chiefdom) can
    submit whole to its overlord within a few years with no warning, and "The seat is lost" then says it submitted. Lane N3b: when the overlord could soon take the realm whole (a vassal for most of 80 years and
    far the stronger at your capital), the card says so and comes every 10 years: **Keep paying** (what the court does if you leave it
    to them; it ends with the realm absorbed) / Defy / **Defy, with an ally** (the tribute stops and an alliance is sought with the
    overlord's rival in the same breath; only when such a rival is known; lane R1: the button names the ally, "Defy, with X as
    an ally", and the "Because you…" line says whether X came).
    Lane R1: the year your realm bows comes **We bow to an overlord: X** (a vassal: a share of grain and revenue each year,
    and X protects you) or **Tribute to a stronger realm: X** (a tenth of the capital's revenue for 30 years): Pay / Defy /
    Defy, with an ally; it comes whatever the gap. The plain card (every 30 years while you bow) says since when, and whether
    the overlord stands at your gates or is far. **To be taken whole: X**: your realm has fewer than 6 towns and a neighbour of
    three times its people or more would have its capital bow (the test runs every 10 years; no realm is taken whole while it is
    at war). Against your overlord: Keep paying / Defy / Defy, with an ally; against another neighbour: **Strike at X first** /
    Fortify the capital / Seek an ally / Endure (what the court does if you leave it: the realm is absorbed).
  - Match: Arrange the match / Decline
  - General: Honour him / Purge him / Ignore it (Honour gives gold to the court: a Placate order)
  - Plague: Quarantine the ports / Move the court / Endure (Move the court names the town it would move to, and its
    callback where the court went; lane R4)
  - Faith: Embrace it / Keep the old ways
  - Revolt: Placate them / Fortify the capital / Garrison the town / Ignore it. **Garrison the town** (the old "Crush it")
    is a real order now: the risen town is walled and garrisoned (a Fortify order on it). The text says whether the rising
    was put down. Lane N3d: a rising that won is **A town breaks away: <town>** ("it governs itself now", or "it is part of
    X now"): Placate them / Strike (when it joined or made a realm) / Fortify the capital / Ignore it; it shares the Revolt
    card's 40-year spacing, so a breakaway may come only as a feed line ("Kidezi rose and broke away from the crown").
    Lane R1: **Provinces rise: <town>** comes whatever the gap when a province secedes as a realm of its own, or two towns or
    more break away, or one does inside the 40 years (at most every 5 years): Placate them / **Strike at <the new realm>** /
    Fortify the capital / Ignore it; it says how many towns the realm still holds.
  - Credit (The treasury): Borrow / Raise taxes / Retrench / Refuse the debts. Lane R4: its text names the reason (the
    soldiers' pay behind, the debts as a multiple of revenue, the war with X, a default lately); Borrow in a war borrows for
    the war.
  - Charter: Grant it / Refuse
  - Betrayal: Make a separate peace / Stand by them
  - Frontier: Send settlers / Explore further / Stay at home
  - Crop: Take it up / Ignore it
  - Idea: Seek it out / Ignore it
  - The merged systems' cards (each comes from something that happened to your realm that year; seat/watch.ts mergedCards).
    Every option but the last gives a real order, named in its line of consequence; the last is the court's own course:
    - The crown defaults (Default; finance): Raise taxes / Refuse the debts / Placate them / Retrench
    - The war chest (WarChest; finance): after your realm declares a war (by your Strike or the court's own doing: lane N3d,
      always, once per enemy in 15 years; "At your word, we have declared war on X" after your order, "The court, to which you left the matter, …" after a deferral, else "Our court has declared war on X, our own tributary"), Borrow / Raise taxes /
      Retrench; when the soldiers go unpaid, Sue for peace / Raise taxes / Borrow / Fight on. Its text gives the treasury
      as it stands ("The treasury holds 6.1 years of revenue and owes little…").
    - After the battle (Battle; battles, at least 300 men on the field, both armies together, at most one every 8 years;
      lane N3d: only while that war still goes on): won, Offer terms / Reward the army / Fight on; lost, Sue for peace /
      Raise taxes / Recall the general (if he still serves) / Fight on
    - A bluff exposed (Bluff; beliefs): a rival's bluff seen through, Call the bluff / Defy (if it is your overlord) / Stay
      out; your own seen through, Raise taxes / Fortify the capital / Seek an ally / Endure
    - An intelligence report (Intelligence; beliefs): a rival's secret alliance revealed, Seek an ally / Fortify the capital
      / Ignore it; its spies caught, Strike / Renounce it / Fortify the capital / Ignore it
    - Disaster (an eruption, quake, wave or flood that killed at least 200, a town destroyed, a volcanic winter):
      Send relief / Raise taxes / Move the court (if it struck the capital; the line names the new seat) / Endure
    - An ally calls (AllyCalls; oaths): Join the war / Renounce it / Stay out (lane R1: the text names the enemy, who declared
      the war and when, and since when the ally is yours; the button reads "Join the war on X")
    - Betrayed by an ally (Betrayed; oaths): Avenge it / Seek an ally / Endure
    - A city breaks free (Commune; city-states): Strike / Seek an ally / Stay out
    - A cold war (ColdWar): Seek an ally / Raise taxes / Fortify the capital / Endure
    - The merchant houses take sides (Houses; families): Placate them / Fortify the capital / Ignore it
  - A full treasury (Patronage; lane N3c, seat/watch.ts patronageCard): at most once in 40 years, checked every 5 years at
    peace or the year a war of yours ends in your favour, only in a year with no other card (and it does not hold back the
    next one), when no great work of yours is under way and the treasury holds one and a half down payments.
    **Commission a monument** (the button names the work and the town: a victory monument at the capital after a war won within 25 years, a
    great temple of the crown's faith where the town follows it, a great library where your people write, else a market hall;
    in the capital, or a town of at least 2,000 people and half the capital's) / Retrench. It costs 2 years of the crown's
    revenue at once and a quarter of a year's every year it is building (unpaid, the work stops); it takes years (lane R2: a
    monument 10–18, a market hall 14–24, a library 15–30, a great temple 15–35), each year at war adds a year and has a 3 in 10
    chance that the war takes the masons and the coin, and a crown default, a rising of the town, a civil war, a sack or losing the
    town ends it unfinished. **The masons ask for more** three times (lane R2), evenly on the way through the work: the same
    card comes again whatever the gap, titled **The masons ask for more: <town>** (lane R4; "The masons at work on the market
    hall at … say it has cost more than was reckoned"; lane R2: it says what they ask and whether it is their first, a later or
    their last ask): **Pay the masons** (three quarters of a year's revenue, or about a third of what the treasury holds if
    that is more: lane R2) / Retrench. Unpaid within 2 years (Retrench, or left to the
    court), the work is left unfinished. The option shows **"Odds the work is
    finished: N%"** (from the HUD's yearly hazards; the realm's 50-year odds do not move). Lane R4: the line says the years
    of work left (at an ask, reckoned from the years so far) and the yearly risk of a coup, a
    rising or a default behind the figure, so a jump can be read; and how many asks are still to come ("the masons will ask
    for more 3 times on the way", "the masons may ask once more", "this is the masons' last ask"). The dashboard's feed shows it rising
    ("… is rising: 9 years of work so far (such a work takes 15–35); halted by the war with …"), and a later card's "Because
    you…" line says it was finished or why work stopped. Left to the court, it retrenches.
  - With battles on, a general of yours who wins renown brings the General card (Honour / Purge him / Ignore it).
  - A general too victorious (Recall; lane R5, with the recall switch; seat/watch.ts): a famous general of yours (not the
    ruler) who has won at least twice in a war still going and took a town within two steps of the enemy's capital this
    year: **Recall him** (next year he is called home: no coup from him, the war's peace chance rises that year, his base
    town's cohesion falls) / **Let him finish** (he fights on; his fame keeps the coup danger up). Urgent (it answers this
    year's victories), at most once in 10 years. Left to the court, it recalls him. AI courts recall their own generals by
    chance (more when the general's fame makes the throne fear him, less under an able ruler).
  - Credit comes when the crown's need is at least 0.4 (debts, arrears, a recent default, or a war with some debt).
- **The seat is lost** says how, as the chronicle does (lane R4): "the realm was conquered by X", "the realm submitted to X
  and was absorbed", "broke apart", "dwindled away", "was taken back into X".
- **A reign ends:** when a ruler of your realm dies or falls, the next pause first shows **"The reign of King X the …
  ends"**: its best moment, years, how it ended, every decision of the reign as a row (v20: the lesser ones fold), what came of each
  (an order's outcome; "it was still in hand when the reign ended"; for a choice with no order, what that meant: "our ally
  fought its war without us"), the epithet (ui/seat/throne/summary.ts throneEpithet: the
  sagas' epithet, varied so two reigns running rarely share one; "the Child-king" only for one crowned a minor; lane R4: a
  great work's epithet, "Market-maker", "Temple-raiser", only when the work was finished within the reign), **Share this reign**
  (a link that replays it: lane N3b, it keeps only the choices made up to that reign's end and opens the view at its
  year, `year=`) and **Continue**.
- **Your throne** (the dashboard, the right column's context panel while seated; on a phone, the bottom sheet): the
  realm's arms and age, the ruler's and heirs' medallions, the ambition and its picker, the **odds of 50 years
  unshaken** (no overthrow, contested succession, default, a quarter of the realm lost to risings, or a war lost badly: a
  quarter of it taken, bowed as a vassal, or its end). Lane W2: read the figure as a forecast that has been checked against the
  sim's own histories: of realms shown 40%, about 40% had no such blow in 50 years. The chance of keeping the
  seat is the second figure, **still standing** (v34): mostly above 90%, lower at war with a much stronger foe, with little
  Authority, and lowest while a lords' league stands. A war's yearly risk is shown under the hazards and holds while the war lasts (some 5 more years), the meters (Treasury, Debt, Legitimacy, Unrest, Authority, War) with ▲/▼ since the last
  card, the **yearly hazards** each with **Why?** (its factors: an unpaid army, magnates, a famous general, your orders,
  deference; "A town breaks away" names the likeliest towns and the levers: gold for the restive, a garrison, and taxes
  that stir them), the realm's age (not a risk: states do not die of old age), **Your realm** (successions, coups, rulers
  fallen in battle, wars begun and ended, towns that broke away, named heirs who died, what came of your choices, towns
  lost, centuries passed) and the past **Reigns** with share links. Lane N3d: the dashboard is a column 320 px wide; it no
  longer covers the globe. "Take this throne" is hidden while
  you are seated. The drama strip over the timeline marks the seated span and each card's year in blue. On a phone the
  sheet opens the **Your throne** tab (half height) at the reign's first card (lane N3b).
- **What you can know:** cards describe what your realm's people know (the fog). A bot or play-tester must judge only from
  the screen: the card, the meter, the chronicle and the map.
- **Names:** cards, the dashboard and Factions use the same name for a realm (its written name, "North Vashtar"); towns
  are named as they are said in the year (`lang=1`), so a town's name on a card can differ from an old chronicle line.
  Within one line, card, caption or ring a place has one name: the one said in the event's year; landmark names carry
  their town in that form ("the Great Temple of Dengifir at Dengi"), and the globe's town labels show the name said in the
  year shown (lane R3). A
  curated seat names its realm as the dashboard does; if Factions has no such realm at that year, the realm is gone.
- **Your orders in the inspector** read "By the throne's order: Kidezi, ordered to raise walls" (a Nudge reads "Nudge: …,
  urged to …").

### What binds a crown (link version 7 and later; seat/bind.ts, ui/seat/throne/bind.ts)

- Two meters stand over the options. **Chest**: years of the crown's revenue. **Authority** (0 to 100): what your word is worth without silver, with what
  moved it since the last card ("a new ruler −12, a war won +9"). Tap either for what it does now. Coin buys, Authority commands.
- **The lords' price** (Pay the lords, Buy the towns' calm, Honour him; the sum is on the badge): from half a year's revenue; half as much again for each payment in the last 30
  years, more for a chest above 2½ years, more at low Authority. Each further payment also quiets fewer of them and costs 4 Authority. An option you cannot pay for is shown greyed.
- **Order them home** (on a crisis at court and on the league): free, with a chance the card says (about 8 in 10 at Authority 95, 4 in 10 at 40). Obeyed: the quarrel ends, Authority +6. Defied: −12.
- **Authority falls** with every new ruler (−12; −5 if the lords had sworn to the heir; −22 a child, −18 disputed, −28 a usurper), a war lost (−10), a default (−15), soldiers unpaid,
  a quarrel waited out (−7), heavy taxes (−5), arrests (−7), an heir against the law (−8), a march beaten (−6), a matter left to the court. **It rises** a little every year the soldiers are paid, with a war won (+9), a great work
  finished (+10), relief sent (+3), the chest opened to the lords (+14).
- **Low Authority**: under 70 a war, a march, walls or taxes you order may not be carried out (the option says the chance; the next card says "the lords did not carry it out"); under 55 the lords keep back part of the taxes;
  a coup is up to 3.5 times as likely. From 85 a coup is a third less likely.
- **Under 60 the lords act for themselves**: they may start a war of their own ("The lords have marched on Lothitri without you") or swear a league (below). At 60 and above your court starts no war you did not order; an oath to an ally can still bring you into one.
- **Tolls and duties** come in every fifth year (years ending in 4 and 9), five years at once: the chest jumps by several years of revenue, and is thin before.
- **The chest**: the court eats a tenth of what lies above two years, every year, and wars cost a third more than before. Above four years the hoard itself makes a coup likelier and your rival dearer.
- **A full chest** (from 4½ years, at most every 55 years, at peace): **Open the chest to the lords** (Authority), **Arm and drill the levies** (army +20% for 12 years), a great work, or keep it shut.
- **The chest is empty** (with a war on, or soldiers unpaid): **Borrow from the lenders** (2 years' revenue now, 2¾ in ten years), Raise taxes, or live on what comes in.
- **The lenders' day**: **Pay them**, **Give them the customs** (15% of the revenue for 20 years), or send them away unpaid (Authority −15, no loan for 25 years).
- **The lords swear a league** (only under Authority 60): while it stands the card says the chance a year that they take the throne. **That ends the seat.** **Sign their charter** (7 in 10 that enough of them sign; once in 100 years: lords who have a charter and swear again want the crown; 7% of the revenue for as
  long, Authority −12), Buy them out of it (3 in 4), Order them home, Arrest its leaders (1 in 7 or more that they strike first), or wait. It comes again every five years; above 65 they may go home by themselves.
  A coup without a league is as before: a new house takes the throne and you go on.
- **Heirs** from the age of 12 are spoken of: "quick, and the captains listen", or "slow", or "drinks". It is true: a poor ruler is weaker in war and likelier to be overthrown. Passing over the law's heir costs no silver but 8 Authority, and a disputed succession
  is likelier for it, less so for a crown that is feared. The succession card also comes when the law's heir is a poor one and another is much better.
- **A free town's charter** costs three quarters of a year, is likelier at high Authority, and counts for Lord of the whole land.
- **Short cards** (all links): a card shows the first sentences of its situation, and each option's first Gain and Price, said shorter than under **Details ▾**, which opens the whole text and stays open for the next cards. An option without a Price line costs what its badge says. What cannot be paid for is greyed with the reason; its terms are under Details. The chance, the risk word, what it does to Authority, and danger to the throne or the capital are never left to Details alone. A story's own text is told whole, and long story cards have no picture on a phone. A network's cards are cut the same way.

### Your ambition and your rival (link version 6 and later; seat/goals.ts, seat/rival.ts, ui/seat/throne/ambition.ts, rival.ts)

- **What will this reign be for?** (Ambition) is decision 1 of the seat's first year, unless the link names one (`amb=`). It offers two
  to four ambitions within this realm's reach, and says what each takes: **Lord of the whole land** (win and hold 3 to 8 towns, by war or by a
  march: about two in five of the towns of your land that answer to someone else; a town lost again no longer counts), 
  **Something that outlasts us** (one great work you commissioned or whose cause you ordered), **The richest crown of all** (the richest realm 25 years
  running), **Keeper of the faith** (hold a faith's holy city and kneel to that faith), **Two crowns, one house** (the house on two thrones),
  **A house that lasts** (one house on the throne for 100 years; a new house starts the count again). Left to the court: A house that
  lasts. Your heirs carry it on. Once it is done, "What will your house do next?" offers the others.
- **The count** ("3 of 6 towns", with ▲ or ▼ since the last card) is under the title of every card (on a phone beside the year, the ambition's name on the row with **More**), in Your throne, and in the **chip** over
  the map between cards (tap it for Your throne). An option that moves it says so in a blue line ("If the town falls, that makes 4 of 6
  towns.").
- **Your rival** is named beside it in the first year (Rival): a neighbouring ruler ("King Oru of Vosk wants Tezu"), a free town's leader
  where no realm at your border counts, or a lord of a restive town of your own. The cause is always true: a town you took, a province that broke
  away, an old war, a broken oath, a refused match, another faith, a shared border. The row at the foot of
  **Since the last card** says in a few words how it stands ("King Oru wants Tezu"); **More** on that row, and Your throne, say who they are,
  what they want and the last thing they did.
  - **They ask** (… wants X; … asks again): **Give up the town** ("Give up X": the quarrel ends, the town is gone, Authority −12) / **Buy them
    off** ("Buy King Oru off": 1.25 years' revenue, more each time; quiet for some 13 years; over if they die content) / Offer a marriage (a dowry, paid even if
    refused; the card gives the chance) / **Burn their town** (a raid; the card gives the captains' chance) / **Refuse him, and wall X** (half a
    year's revenue: a ditch and a garrison now, stone in two years where the town is big enough) / Refuse (free today; they grow angrier).
  - **They act** between cards, as news: raids on a border town, a town stirred up, an alliance with another of your ill-wishers.
  - **… gathers an army** (or **calls on X to rise**) comes two years or more before they march, with the chance that they do and the chance that
    X holds if they come: Wall X / Call up the levies (the towns grumble) / Seek an ally (the answer comes at once) / Buy them off / Strike first / March on the town /
    Give up X / Stand and wait. Each of the first three says what it does to both chances. After one of them a second card, **… is still at the border**, leaves
    time for one more (Trust to what is done waits). For a lord or a free town: Send a garrison to X.
  - **Their war is for the town they want.** The war card tells the town's chance. It ends when they hold it, or any two towns of yours; **if X holds for two summers
    they go home without it**: they pay for their captives if they can, your towns are quieter, your neighbours think better of you, Authority rises, and nobody tries again for
    some twenty years or more. Their army passes your capital by. A war
    *you* begin has no such limit.
  - **When their ruler dies** the heir may let the quarrel drop, or take it up: **A new ruler in Vosk** offers a marriage, a crowning
    gift at half price, a strike while the throne is new, or leaving it.
  - It ends when they are beaten, bought until they die, married, outlived, given what they want, or gone; ten to twenty years later
    there is another.
- **Strike** is offered only when war can be declared that year (no truce, no bond, a border, not hopeless). A province that has just broken away can be
  struck at once. If it still fails by the next year, the next card says why.

### What an option says, and the rules new in version 6 (seat/choices6.ts, ui/seat/throne/bargain.ts, memory.ts, reaction.ts)

- Every option of an ordinary card has two lines: **Gain** (what it can win) and **Price** (what it costs), with the court's own numbers: chances in tenths, coups in % a year, silver in years of the crown's revenue beside what the treasury holds. The risk word, the odds and the ambition's line stay below them.
- After a choice the panel shows one line of what people see and say that day. It promises nothing; what came of it is on the next card ("Because you…").
- Cards remember: when we took a town and how long we held it, our last war with a realm and its end, what they answered when we last asked, what a captain has won for us.
- **Pay (Placate)** costs half a year's revenue. It is offered only when the treasury has it, and not again within its 15 years unless it calms towns or ends a crisis.
- **A disputed throne or a regency**: Pay the lords; Arrest the loudest lords (no coup for 12 years, no coin; the army a tenth weaker, and at least 1 chance in 7 they strike first); Stand firm and wait (free; the quarrel runs its course).
- **The succession**: naming an heir costs a quarter of a year's revenue in gifts. Another than the law's heir is offered only when it wins something: a grown ruler for a child, or your own child for a cousin.
- **Provinces rise, a town breaks away**: keep the others with gold; strike or march; or **Let it go** (Authority −8; the quarrel with the new realm falls to a third). A hamlet's leaving is news, not a card.
- **A free town**: March; **Offer a charter** (a year's revenue; about 3 to 6 chances in 10; half the silver lost if they refuse; no dead; it does not count as a town won for Lord of the whole land); or leave it alone.
- **A full treasury**: a great work, or gifts to the great families, or keep it. Once in 80 years unless the ambition is a great work or a war was just won. The masons ask for more **once**, half way (1.5 years' revenue, or 40% of the treasury if more): pay, pay and tax the towns for it, or send them home.
- **An alliance sought by a card is answered the same year**; the card tells the chance. **Tribute** for peace is accepted 7 times in 10 a year (a plea for peace alone: 3 in 10).
- **Disaster**: sending nothing leaves the town nearer to rising. A flood far from the capital that kills few is news.
- New crops and ideas come only to a throne set on riches (ideas also to one set on a great work), and cost a quarter of a year's revenue. A match costs a dowry of the same.
- A war of your own word brings the war chest card only when the treasury holds less than 3 years of revenue; never for a war already over.

### Your war, in the middle of it (link version 7 and later; seat/steer.ts, ui/seat/throne/steer.ts)

- When something turns in a war of yours, at most every 4 years (2 for a grave loss), a card comes: a town lost or won, your captain dead, taken or beaten, their captain
  in your hands, the chest empty, an ally gone home, years of nothing, a worn realm. After 8 years one comes whatever happened. Its title is what turned.
- **The small table** under the text is the war in a glance: what each side has taken, how many men each can field (theirs as you believe), how worn each is (at 100% a
  realm must make peace). The text gives what your **captain** gives you of winning the next battle, and what they said the last time and how it went: a bold captain promises too
  much, a cautious one too little. It also says which town the enemy comes for next, and the chance that it falls: that figure is the plain one.
- **Terms** (the button says what they would sign for today: "Offer peace as things stand", "Offer peace, and silver", "Offer peace, and Tezu", "Offer peace, and bow to them", "Ask for
  silver to end it", "Ask for Tezu to end it"; in tables Seek terms): the answer comes the same year, with the chance shown. The price follows how the war stands: the
  next fields, the wear on both sides, the towns taken. They sign more readily when worn, late in a war, and when a captive goes home with it.
- **Give the army to X** (Change the captain): a named person with an age, a record and a temperament, and the next battle and next year with them beside what they are now. Bold: strikes a third
  harder, guards a fifth worse, wears the realm faster. Cautious: the other way round. Cunning: better against walls and capitals, a little weaker in the open. Beloved: a tenth better
  at both, and a town minds if they are sent away. Steady: as the army is.
- **Hold the line, and give up X** (Hold the line): X is theirs at once; behind the line your towns are more than twice as hard to take (the card gives the chance that
  the next one falls), the war wears you half as much, you attack no more (up to 8 years), and each quiet year they may go home (3 in 10).
- **Hire soldiers**: a year's revenue, 40% stronger for 3 years; the option says what that does to the next battle and to next year. **Buy X back** (Buy our captain back) and **Sell X back to them** (Sell their captain back): half a year's revenue.
- **Press on**: nothing changes. Its risk word is the danger to the next town and to the capital. A war the chest cannot pay is fought on credit: the court borrows at interest without asking, and the option says so. While a line is held it reads **Keep to the line**.

- **Link version 8**: a war that has lasted a year and has had no card gets one then, whatever happened (**A year of war with X** when nothing did: the battles fought, the towns taken, and
  the same answers), before any other turn, and another captain can always be had on it. A war that belongs to another (its friends') is asked about with it.
  **Beaten at X again** comes when your army has lost three times running at one place. A civil war that takes a fifth of the realm's people or more is asked about in its first year (**The realm is torn**).
  **Borrow for the war** (Borrow) stands on the card when the chest holds under half a year: without it, or a loan of the empty chest's card, the treasury runs up no more than about a year's revenue of debt, and then
  the war is fought with what there is. Your own towns, lost in a civil war or a rising and taken back, no longer count for Lord of the whole land.

### An ambition that stands still (link version 11 and later; seat/aims.ts, seat/goals.ts, ui/seat/throne/aims.ts)

- What the ambitions ask from version 11 on: **A house that lasts** 100 to 140 years (ten more than the oldest house next door); **Lord of the whole land** 5 to 8 towns, two in five of those in reach, of which **no more than half may come from one crown**;
  **The richest crown of all** 30 years in all, 50 if you are the richest already (a bad year stops the count and does not undo it); **A cousin on every throne** (it was Two crowns, one house): 2 to 5 of the neighbours’ houses joined to yours by
  marriage at one time (a war between you, or a new house on either throne, undoes a wedding); **Keeper of the faith** four steps (kneel 1, the holy city 2, a great temple 1); **Something that outlasts us** two great works (one for a realm of
  fewer than thirty towns), four steps each: begun, half built, roofed, finished.
- When the count has not moved for eight years, and nobody else has asked for you in six, the card "<ambition>: ten years, and no nearer" says why (who is richer and by how much, a truce and its year, every neighbour stronger, the masons' price)
  and offers up to three answers that would move it. Leaving it (**Let it wait**) costs nothing, and it comes back in ten years or so, later each time you leave it.
- Orders you know (a claim, a march, a marriage, a great work, a faith, taxes), and new ones: **Tell them to give up a town** (the chance falls with their army beside yours; refused, Authority −4 and bad blood; the town counts as
  won), **Buy a town** (1 to 3 years' revenue, paid only if they sell; likelier from an empty chest), **Found a great fair** (1½ years' revenue: your towns' trade brings half as much again for 20 years), **Lower the tolls by law** (a quarter of
  the revenue for 15 years; the towns keep it, and are calmer), and **Give it up, and choose another** (Authority −5; next year you are asked again what this reign is for): offered once nothing would move it, or nothing has for 40 years.
- Small matters (a polite letter to a new crown, land nobody holds, a first council, a town without walls) come only where they matter: a neighbour nearly your size, an ambition they serve, little Authority. Else only to break a long silence.

### A war is over (link version 11 and later; seat/peace.ts, ui/seat/throne/peaceCard.ts)

- Every war of your realm that ends has a card in that year, whoever made the peace: the towns won and lost, whether it brought the town it was fought for, the bond it left, the dead. Then up to three things to settle:
  **Tell them to give up a town** or **Buy a town** (the one it was fought for, or the largest it cost you; likelier when you came out the better), **Make them pay for the war** (silver from their chest, 8 chances in 10, and they hate you for
  it), **Make it a friendly peace** (bad blood falls to a third, the truce ten years longer, Authority −3), **Look after the widows** (half a year's revenue: Authority +5, calmer towns), a monument to a victory. **Let it stand as it is signed** costs nothing.

### Quiet years (link version 9 and later; seat/quiet.ts)

- When about eight years have passed without a card, the court brings what concerns the realm most just then (Tidings; the title is the matter). The last answer always leaves it be, and that, or the court's button, **costs nothing**:
  **The truce with X ends in 801** (from that year either may march), **X and Y at war** (one of them your neighbour, and glad of a friend), **A new ruler in X**, **X is 19** (a child of the house of an age to
  marry: two courts, each with its army and the chance that it agrees), **X's first council** (your own new ruler), **X has outgrown the capital**, **X is restless** (how near it is to a rising, in per cent),
  **A sickness at X** (abroad, not yet with you), **X has no walls** (the border town a neighbour would come for), **Land that nobody holds** (send settlers) or **The edge of the map** (send explorers).
- **Silver, and nobody to spend it on** comes after six quiet years when the chest holds four years or more. Beside a neighbour half as strong again as you or more, it offers walls at that border, an alliance, drilled levies. With little
  Authority it offers the lords' share first (Open the chest). Otherwise: press a claim (from Authority 70, where the lords carry it out), begin a great work, drill the levies.
- **A realm in danger** (a war on, the lords' league, a debt, a quarrel at court, under a year of revenue in the chest, Authority under 55) is told so in the card's own words, and no claim, great work, drill, dowry or move of the court is offered.
- Every price says what stays in the chest. An alliance is offered only where the chance is 2 in 10 or better, and the chest is opened only where there are ten points of Authority or more to win.
- The answers are orders you know: **Offer X a marriage** (Offer a match; a quarter of a year's revenue, whether or not they agree), **Offer X an alliance** (Seek an ally), **Wall X** (Garrison the town), **Gifts for the
  lords and the towns** (Placate them), **Move the court to X**, **Quarantine the ports**. Every chance shown is the one the order acts by.
- The same matter does not come twice in 45 years (25 when there is nothing else), and a kind that came lately gives way to another. A routine card due soon after one of these is left to the court instead; never the naming of an heir, provinces that rise, or a chance of war. The rival's cards of asking come 18 years apart (15 before), routine cards seven years after the last card (four before).

### Throne stories (link version 5 and later; sim/history/seat/stories)

- A story begins when the realm's own history gives it cause, and comes back every few years until it ends. Its card has its
  own title and its own button words. What you choose is remembered: it decides which card comes next, and how hard it is.
- At most two stories run at once and one story card comes in a year, about one a reign in the long run. A story's card takes the
  place of a routine card that falls due soon after. A story's opening
  may stand in for the ordinary card of the same matter (a child's accession: no "A crisis at court" that year).
- An option may move **Authority** beside what its order does; the line says so ("Authority −32."). Authority lost makes the
  throne less safe, successions more contested and the provinces restless. "Take the power back" restores it all at once and
  leaves the throne less safe for ten years.
- What is paid for fails when the treasury is empty, and the next card says so.
- Every story ends: the ending is the first line of "Since the last card", on the dashboard's feed and in the reign's
  summary, whose last line may be the ruler's epitaph. If the house loses the throne, its stories end with it.
- What the buttons mean, whatever their words (the button's picture and risk are the same in every story):
  - Give the power whole; Divide the power; Keep the means in hand; Take the power back; Buy it; Break them;
  - Let it be (the court's own course); Spare them; Send them away; Find out the truth; Raise them higher;
  - Bind them by marriage; Settle the succession; Answer with an army.

The stories in play (written by `scripts/story-primer.ts --write` from each story's own file; do not edit by hand):

<!-- stories:begin -->
- **The kingmaker.** After a disputed accession the captain whose soldiers settled it sends in the account. The chair
  at your right hand buys fifteen quiet years and costs Authority; a betrothal settles the succession; paying the
  account squeezes the towns; laughing costs almost nothing and is remembered. A few years later a grown kinsman of
  yours is dining with the captain. Naming that kinsman heir takes away the captain’s candidate; arresting the captain
  may fail, and the guards on your gate are the captain’s own.
- **The regent who won’t let go.** A child is crowned and someone must hold the seal: a kinsman, the mother, a
  steward. How much power you give away at the start (the option says what Authority it costs) decides how hard it is
  to get back when the ruler turns sixteen. Taking the seal then restores all Authority but leaves the throne less
  safe for ten years; buying it back costs gold and restores part; arresting the regent later may fail and cost the
  crown. A regent kept weak from the start by the crown’s own guard has nothing to keep, but takes the insult to the
  lords two years on (a mother forgives it): answer it with coin and the seal is handed over in the end; leave it and
  the regent grows strong after all.
- **The exile.** The house that lost the throne had an heir who got away, and lives at a hostile neighbour’s court.
  Write that they may come home, watch the roads, or give out that they are dead: each is remembered. When they are
  grown a letter comes. Bring them home by a marriage and they join the heirs, and may one day inherit; meet them in
  arms, and one battle settles it for good, either way: lose, and the old house has the throne again. What the exile
  took with them on the first card shows whether they want the crown or only to come home. Gold sent to the first kind
  buys saddles.
- **The unlooked-for heir.** After a run of short or bloody reigns the lords crown somebody nobody had thought of,
  because nobody could be afraid of them. The chamberlain has a decree ready. Sign and play the fool (Authority falls,
  the throne is left alone), read it aloud before the court, or sign and quietly buy copies. A line of the first card
  shows whether the ruler is a fool or only looks like one; it decides what happens when the mask comes off. With the
  copies in hand it comes off safely; without them, taking the power back leaves the throne less safe for ten years.
- **The consort.** After a match with another realm’s house, the bride or groom writes home every week, and nobody
  knows what. Reading the letters costs the towns a levy, giving the consort’s people places at court costs gold and a
  little Authority, trusting costs a little Authority, and more questions if something goes wrong. If war comes with
  the consort’s country, the consort can be sent to ask for peace; if it does not, the consort may offer a treaty,
  which their court may refuse.
- **The usurper’s child.** The last ruler took the throne; this one has only inherited it. The old steward, who served
  the house before, has never once used the title. Honour the steward, give the old house its graves back, dismiss
  everyone who served before, or let it pass. Years later a packet of the steward’s letters is stopped at the border.
  Read them, burn them unread, or arrest the writer: whether they are a plot depends on the steward, and one line of
  the first card hints at it. What the steward says at the end depends on both answers.
- **The crown nobody wanted.** A grown ruler takes the throne amid at least three troubles (debts, unpaid soldiers, a
  lost war, a predecessor who fell). A magnate who could have disputed the crown kneels instead, and waits. How you
  find the first money (pay or borrow, give the magnate the purse, tax the towns again) colours what follows. If the
  realm’s troubles are mended within a few years the magnate comes back for the credit; if they are not, to take over.
  Whoever is given the credit or the weight asks for the crown itself five years later. What mends the troubles is
  your ordinary play: coin in the treasury, soldiers paid, no war.
- **The impostor, or not.** Years after a house was driven out with a small child, somebody of the right age says that
  they are that child. Question them before the court, arrest them, or let people talk. A few years later you must
  decide: take them into the family (they become an heir, true or not), pay them to go, leave it, or, if you let them
  gather a following, meet them in the field, where the throne itself is at stake. How the old nurse behaves on the
  first card tells you what the story will not say aloud.
- **The loyal general.** The best captain in the army brings an old or weak ruler the names of the officers who
  offered the captain the crown, and asks for one thing. Granting it costs gold; arresting the captain keeps every
  general quiet for twelve years but weakens the army, and may fail and cost the crown. Some years later a letter
  turns up that says the captain is a traitor. Read the first card again before you answer it: who has a reason to
  write such a letter? A captain put away can be given back the army when the next war comes, for a price.
- **The house’s curse.** Two or more of the house’s last rulers were cut short, and the sexton no longer puts the
  spade away. Pay the old debt people whisper about, look for a hand behind the deaths, set guards, or shrug. In some
  reigns there is a hand in it, and one line of the first card points to it; in others there is only bad luck, and
  looking for a culprit makes enemies. When the reign grows as long as the longest of the short ones, the whole city
  watches how you spend the day. Outlast it by some years and the count is over.
- **The cord on the palace steps.** When famine, sickness or some other blow of nature falls in the same dozen years
  as a lost war, unpaid soldiers or a rising, somebody comes to the palace steps and keeps count. Each knot is a thing
  that really happened to your realm, and the next real one brings the next card; six years without one brings a
  gentler card. Going down in person restores all Authority and leaves the throne less safe for ten years; bread costs
  coin; clearing the steps costs the towns; leaving it costs Authority. What the small knot is for is told only to a
  ruler who asks.
- **The captive ruler.** A child is on the throne and a famed captain moves soldiers into the palace, for the child’s
  safety. How much you hand over at the start decides how much Authority there is to win back at sixteen, and keeping
  the old guard at the door costs the towns a levy. In between, somebody from the kitchen offers to carry a letter:
  writing it raises friends and money outside, telling the captain earns trust at that person’s cost, and silence
  costs a little Authority. At sixteen you can walk out (all Authority back, the throne less safe for ten years),
  arrest the captain (which may fail and cost the crown), buy the key, or sign.
- **The child who was passed over.** Someone of the house, an uncle, an aunt, an elder cousin, has taken the throne
  although the last ruler left a small child. Swear that the child will follow, pay for a school far away, set a
  guard, or say nothing. At sixteen the child comes to see you, and what they ask for depends on how they were treated
  and on who they are: a line of the first card shows it. Naming them is an oath the succession then honours if it
  can; sending them over the border may fail, and cost the throne.
- **The election.** In an elective realm a new ruler wins by one vote, and the elector who cast it wants something: a
  signature on a blank sheet. Sign, pay all the electors alike, or be crowned without that oath: each comes back five
  years later in its own way. When the ruler is old (or long on the throne) you may ask the electors for your heir,
  pay them, or leave them to choose. The story ends with the next election, and what the electors do then is the
  realm’s own history: naming an heir makes a contested vote less likely, never certain.
- **The reformer.** An able ruler, great families with more sons than lands, and a tax clerk who has measured a lord’s
  estate and found it too large. Measuring everything costs the towns a levy and wins Authority; settling it over
  dinner costs gold and calms the lords; sending the clerk home costs nothing at once. Some years later the lords ask
  for the clerk to be tried. You can stand by her, arrest the lord (he commands the household horse, so it may fail
  and cost the crown), sell half the truth for peace, or let the court have her.
- **The conqueror without a grown heir.** A ruler of middle age has won town after town and has only a small child, or
  none. The quartermaster who fed the wars asks who comes after. Have the captains swear to the child, name a grown
  relative, share out the provinces, or laugh it off: each comes back once while the ruler lives, and again when they
  die. Watch the quartermaster: a line of the first card shows whether they can be trusted with the granaries, and
  after the death you must decide. Five years on, the towns still held are counted. If the child grows up first, the
  danger is past.
<!-- stories:end -->

## 6b. The shadow network (a seat of its own; worlds with `v=6` or later in the address)

You are the unseen head of an old merchant house. Start it with **Run a secret network from its capital** on a realm's detail in
Factions, or with `seat=network:<town id>:<year>` in the address. It uses the throne's decision screen (section 6), one card a
year at most; `Esc` or "Do nothing — let the elders decide" takes the safest option and costs nothing.

- **The first years** (`v=7` or later):
  - **What is this house for?** is the first card. *A merchant house*: officials can be bought and are paid every year. *A hidden order* of the town's faith: nobody is paid, ever,
    and nobody can be bought; only what they want most, or what you know, moves them; it grows by one a season (two after a great evening), and a quarter of the takings goes to the poor.
  - **A great noble house** (`v=10` or later) is offered beside these two where the realm has one: a house whose forefathers wore the crown of a realm this one swallowed, or this very crown, or the younger line of the ruling
    house. It lives on **rents** from the land about its town (the panel's own line), and pays for living like a duke. It knows the officials without an informer, and wins them by **a wedding** (dear, loyal, needs a
    cousin; one comes of age about every seven years; for those who want to rise), **a place in its gift** (cheap today, dear every year; for coin, safety, quiet) or **a child brought up in its hall** (cheap and cold; for
    those with a family, or debts). **Everyone watches it**: exposure at home never rests, and a removal is traced to it more easily, though its doors are raided half as often, and while it has land it goes on even when its last house is shut. Its own cards: *The long table* (what to begin with), *The crown would like to see us*
    about every ten years (go with twelve riders, send the heir to live at court, or go with three hundred; staying away costs exposure), *A child for our hall*, and the other great house that *dines with the crown*.
    **Every tie comes back once** as a card of its own, years later: *A letter from the house of ...* (a cousin you married off: keep them writing, stand godparent, or call them home), *The child is grown* (keep it, send it back with a post, or marry it
    for a dowry), *The heir likes it at court* (listen, come home, or marry there). Later weddings grow dearer more slowly than places and wards, and a new reign seldom dismisses someone married into the house.
    When its last house is shut, *The steward hands in his keys*: open one small house on your own land on credit, or go home, **which ends the game**.
    **When the crown knows, its peers judge it the next year**, and the card before it always comes: it gives the chance that they spare it (better for every office it holds; it costs two fifths of the purse), and you may dine them (coin) or give back half the land (half the rents, for good) to raise it. If not, it is struck from the roll **and the game is over**, whatever houses it has elsewhere. Leaving the realm saves the purse and loses the land.
  - **A hidden order's belief** (`v=10` or later; the panel's own line, 0 to 100 and where it is heading) falls with every office, every house after the first, every realm after the first, and coin in the chest above about 40 marks. It makes
    officials likelier or less likely to say yes; under 40 people talk (exposure), under 32 your own begin to leave, under 20 nobody can be asked. Removing a ruler, leaning on someone, cutting someone loose or a raid cost belief; paying for something for the
    town, a great evening and getting someone out raise it. Its own cards: *The lamp burns low* (bake for the quarter, preach, send the least faithful home) and *The novice has counted the chest*.
  - **Someone at the door**, first in the year after you open and then every three or four until you first rule a realm: a small story from what goes on in the world (a general before a campaign, a pilgrim's letter, two
    heirs at one table, a debt, a singer, the house across the street, a clerk with a second book, a family from a town that fell, a clerk who watches you). A house that is short of coin, or has had four quiet years, gets callers of its own: someone who bought your bills (borrow, sell a house, or ask where their coin came from), a parcel to keep for a week, a wedding with no roof. Each answer leads somewhere:
    someone who **owes you** (likelier to say yes, half the price), a **paper** on someone (much likelier when leaned on, a third of the price), an **enemy** who speaks against you
    while in office (exposure every year), an informer, a new house, coin, an honest name. Some come back years later with a second card. Bide our time lets it be.
  - **A season at the court** replaces "Whom shall we approach": it comes about seven years after you place an informer (sooner with a word used) (or the year after Look over the officials), and then about every seven years; each official you hold makes the next much dearer. One option asks two officials
    at once (three after a great evening) in **one way**; "Only ..." asks one of them, 8 points likelier. Each option gives everyone's chance and price; the answers come at once.
  - **Which way suits whom.** *A purse*: those who want coin, and gamblers. *What they want*: a grudge and a wish to rise or be safe, but rising needs two offices, the chancellor or
    a friend on the throne, and safety needs a house abroad (the option says when you lack it); a share costs little today and double pay later. *Leaning*: gamblers with
    a gaming house in the realm, talkers with a wine or music house, the nervous; never the proud. Those leaned on are cold: first to be afraid, first to want more; refused, they become enemies.
  - **A realm's size sets every price** in it (a kingdom 1, an empire 1.6, a chiefdom 0.7): when it changes, a news line says what your people there cost from then on, and the panel shows their yearly pay.
  - **Behind the throne** follows the realm: at war it offers peace or a call to an ally, with a full treasury a great work (our masons are paid), with restless towns calm, and a levy again only after seven years.
  - **What it asks changes** (`v=8` or later): the card's title is the matter. **The strings show** (exposure: silence, lying low, an honest name, one house fewer); **The head under the crown** (a new, old, very young
    or hunting ruler: stand behind them, name the heir, have them removed); **Our realm at war** (peace, a call to an ally, a levy); **One chair is not ours** (look over the fifth); **X has stopped smiling** (one of
    ours grown cold: pay, promise, or let them go); **X, next door** (war, or turn to another realm we are in); **The strongroom** (build, war, a levy). When none of these is so, **Behind the throne** as before.
    The matter most out of the ordinary comes first, and one told lately later. Nothing is capped: price, exposure and whom you have inside are the limits.
  - **Coin is hard to hide.** Above about 110 marks (more in an empire, less in a chiefdom) the purse itself adds to exposure every year; the panel says "too much to hide". Spend it: **Give a great
    evening** (nine years of good will: officials 10 points likelier, three a season), **Pay for something for the town** (your houses there draw two fifths less notice for 12 years), a house, silence.
- **The panel** stands where the Authority meter would be: the purse and a year's gain or loss; **Exposure** in the realm the card is about
  (0 to 100, marks at 38, 56 and 74), how far the hunt has come, where exposure is heading and the chance of a raid; the five offices, who holds
  each for you and how they are; and the other realms you are in.
- **How to win**: hold **four of the five offices** of a realm. "Behind the throne" cards then let you lead it to war, make peace, name
  its heir, calm its towns or raise a levy. Winning the fourth office has a card of its own. Held for 12 years (the panel counts them), the ending is told, and you may play on. An empty chair must be filled within three years, or the hold is lost.
- **How to lose**: when your last house is shut. The loss screen says what undid you and offers **Try again** and **Go back ten years**.
- **The hunt** moves one step a year: at 38 questions are asked; at 56 one of your houses is watched, earns less and may be raided any year;
  at 74 people of yours are taken; at 100 the crown knows, and **the next year it shuts every house you have in that realm. Waiting does not stop it.**
  What does: Leave the realm, Give the crown a master (coin, one of your own, and a house; the watch on your doors stays), Buy silence at three times the price, or the ruler's end.
- **Exposure** grows with houses and officials (each official more in one realm counts for more), refusals, word sold, levies, and above all a traced
  attempt on a ruler. It fades by itself, more slowly while a hunt is on. Lie low, Empty the back rooms, Cover our traces and Close a house lower it.
  **Silence** takes off 30 at once, but more than half comes back within a few years, and each time costs more than the last.
- **People**: every official and informer has a name, something they want and a weakness (seen only with an informer at court). A gambler's debts are cheaper
  to buy once you have a gaming house there; someone who hates the throne says yes more easily; the nervous are the first to be afraid. They ask for more,
  are frightened, are taken. **Get them out**, look after their family, or cut them loose: the others remember, for good or ill.
- **Winning an official** (links of `v=6`; later ones have the season at court, above): "Look over the officials" brings a card next year with everyone in office who is not yours. You choose **one** to get to know; two years
  later you ask them, once: with a purse; with what they want (dearer, likelier, and they are more yours); or by leaning on their weakness (cheap, but they are colder, and
  a refusal is louder). The last two need an informer at court. One who refuses is shut to you for 15 years, as long as they keep the office. The list comes
  back a year or two after a yes, and about three after a refusal; you can also look over the court again yourself.
- **Greyed options** (a dashed frame, no button) are what you cannot do now: too dear, with the price, or a door that is shut, with the year it opens.
- **A framed headline** above the panel is news in its own right: a realm won or lost, the end of a ruler who mattered to you, what became of an heir you named.
- **Risk** on a card is about this moment: waiting is "grave" when it would end the network. A watch moves to another house once the first is emptied or shut; the panel names the house.
- **Choosing**: "Turn to" another realm makes the next quiet
  season about it. What an office does: judge, raids half as likely and people easier to get out; spymaster, a third less notice; treasurer, coin every
  year; chancellor, your people keep their places longer; marshal, a ruler is easier to remove.
- **Rulers hunt by temper**: some break doors, some keep lists, the pious cannot be bought cheaply, and one you struck at never lets go. A ruler you stood behind, or an
  heir you named, does not hunt you.
- **Removing a ruler** needs an informer at that court and a lot of coin. The card gives all four outcomes (done or failed, seen or not). Each attempt
  makes the next 10 points harder for 30 years. A card follows either way: cover your traces, fill the court, stand behind the new ruler.
- **Exile**: shut out of one realm you live on in another. You cannot open houses there again until "The road home" comes.
- **No act is capped.** What limits you is exposure, coin, and whom you have inside.
- **Cards**: What is this house for?; Someone at the door (the card has the story's own title); A season at the court; The back room; Whom shall we approach; An approach (the official's name); Word from the court; A ruler who hunts us; the hunt (Questions are asked, We are watched, The hunt closes in, The crown knows);
  someone wants more, is afraid, or is missing; They came at dawn; what followed a great deed; Exile and The road home; The books do not balance; An empty chair; Behind the throne.
- **Buttons** (the card names the town, the person or the ruler): Open a house; Open a house abroad; Place an informer at court; Offer them a purse; Offer them what they want; Lean on their weakness; Get to know an official; Have the ruler removed; Lie low; Bide our time; Buy silence; Close a house; Sell the word; Keep it to ourselves; Use it: look over the court; Put our own forward; Let the office go; Pay them; Let them go; Lead the realm to war; Have the realm make peace; Calm the towns; Raise a levy, and take our share; Stop an official’s stipend; Look over the officials; Turn to another realm; Empty its back rooms; Get them out; Cut them loose; Look after their family; Promise it; Refuse; Send them away for a while; Hold them to it; Give them a master; Leave the realm; Name the heir; Cover our traces; Fill the court while it grieves; Stand behind the new ruler; Keep away from the palace; Take our share of the spoils; Leave the spoils to the realm; Send for those who got away; Go home; Make a life here; None of them. At the door, on the first card and for coin (the card's own words name the matter): Do them a kindness; Keep what we learned; Turn it into coin; Make a bargain; Take them in; Act against them; Back the first in line; Back the other one; Give a great evening; Pay for something for the town; A merchant house; A hidden order; A great noble house; Call an ally into the war; Have the crown build.

## 7. Playing sensibly (for bots and play-testers)

1. Before judging anything, set Sun to Follow (`S`, then Follow), turn on Follow the story (`H`), and frame land: Factions,
   then the realm, then its capital.
2. Take a living throne: the top realm of the Factions list in the chosen year.
3. Use 16× (`4`) between cards and read every card in full before choosing.
4. Note whether a later card or chronicle line shows what your last choice did. That is the "visible consequence" the
   harness measures.

## Coming back: Continue, thrones in trouble, today's throne (v24, lane sv)

- **Continue** (the gold button, first on the start page) opens the last throne game that is not over, at the card that was waiting. A game is kept by
  itself after every answered year of cards. If two cards come in one year and the page closes between them, the first is asked again. Watching a world
  is not kept.
- **Your reigns** lists the games: ↗ shares one as a link, × deletes it (**Undo** for 8 seconds). **Keep a copy** sends all of them out as one file and
  **Bring a copy back** reads it. A game whose replay comes out otherwise after an update says so, and the old one stays in the list.
- **Thrones in trouble**: six starts with a goal and a number of years. The line under each is what the bots did with it ("Hard: 2 of 5 test reigns won"). One of them is a shadow network's: four of a realm's five great officers in your
  pocket. A start with a goal asks for no ambition; the rival comes as ever.
  The goal's count stands over the globe and on every card. The ending comes in the year the goal is reached or lost: **Share the result**, **Try again**,
  **Rule on** (or **Look around** once the realm is gone), **Start page**.
- **Today's throne**: one start a day, the same for everybody on that date. The first finished try is the day's result; days in a row are counted. The ten
  marks: 🟩 peace, 🟥 war, 🟨 a town rose, 👑 won, 💀 lost, ⬛ the years after. `daily=2026-12-24` opens the start page with that day's throne.
- `scn=` in a throne link is the goal. It changes nothing in the history.
