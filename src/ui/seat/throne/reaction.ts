// lane Y3: the moment after a choice, before any outcome is known: one line of what people see and say (it was "Envoys ride and orders go
// out. The years go on…" for every choice, and "Nothing is done" for every wait). It never promises a result: the next card tells that. DOM-free.
import { DEFER_OPTIONS, DecisionKind as DK, SeatOptionKey as K } from '../../../contract.ts'
import type { History } from '../../../contract.ts'
import { otherWord, polityWord, subjectWord, townWord } from '../seatFormat.ts'
import { isStoryKind } from '../stories.ts'

type Lines = readonly string[]
/** Per kind of card, then per option: {them} the subject, {at} the place, {us} the realm, {cap} the capital. `any`: the option on any other card. */
const ON: Partial<Record<number, Partial<Record<number, Lines>>>> = {
  [DK.Opening]: {
    [K.StayOut]: ['The horses are unsaddled. An old captain hangs up his helmet and says nothing at supper.', 'On the border of {them} the watchfires burn as they did yesterday.', 'The map of {them} is rolled up again, and somebody is told to dust it.'],
    [K.OfferMatch]: ['A painter is sent for, and told to be kind about the nose.', 'The envoys ride for {them} with a portrait packed in straw.'],
  },
  [DK.WarOnUs]: {
    [K.FightOn]: ['Bells ring in {cap}. Men walk in from the farms carrying whatever has an edge.', 'The gates are shut at noon, and the smiths work through the night.'],
    [K.SuePeace]: ['A rider goes out under a white cloth. The soldiers on the wall watch him the whole way.'],
    [K.OfferTribute]: ['Clerks count silver into chests by candlelight, and count it again.'],
  },
  [DK.Heir]: {
    [K.NameHeir]: ['The lords file past and put their hands between the heir’s, one by one. Two of them are slow about it.', 'The name is read out in the great hall. In the silence after, a bench creaks.'],
    [K.LawDecides]: ['The lawbook is put back on its shelf. Every lord goes home and works out which cousin he prefers.', 'No name is read. At the feast, three different heirs are toasted at three different tables.'],
  },
  [DK.Crisis]: {
    [K.Placate]: ['Carts leave the treasury by the back gate. By evening the loudest lords have lost their voices.', 'Rings, fields and offices are handed out, and everyone swears to have been loyal all along.'],
    [K.Purge]: ['Before dawn there are boots on the palace stairs, and doors that do not open again.', 'Four chairs at the council table are empty in the morning. No one asks.'],
    [K.Endure]: ['The doors of the hall stay shut. Outside, the lords stand in two groups and do not greet each other.', 'You keep your seat and say nothing. In the taverns of {cap} they are laying bets.'],
    [K.FightOn]: ['They carry the dead ruler home on a shield, and the army turns to face the enemy again.'],
    [K.SuePeace]: ['The drums stop. An envoy rides out beside the wagon that carries the dead ruler home.'],
  },
  [DK.Revolt]: {
    [K.Placate]: ['Heralds read the lifted dues in every market square. In some they are cheered.', 'The tax-gatherers are told to be polite this year. Nobody knows what to make of it.'],
    [K.Crush]: ['Soldiers are billeted in {them}, two to a house. The bakers are told to bake for them first.'],
    [K.Ignore]: ['The crown’s banner is taken down from the road to {them}, folded, and sent home.', 'In {them} they wait for the army all summer. In autumn they begin to repair the roofs.'],
    [K.Strike]: ['The road to {them} fills with wagons. Farmers along it bury their silver.'],
  },
  [DK.FreeTown]: {
    [K.MarchOn]: ['The levies go out by the {them} road, singing for the first mile.', 'In {them} the bell rings, and they drive the cattle inside.', 'By noon the road to {them} is dust from end to end.'],
    [K.Grant]: ['A clerk, two masons and a chest of silver set out for {them}. The council there puts on its good coats.', 'The charter is read aloud in the square of {them}. An old woman asks to hear the part about taxes again.'],
    [K.StayOut]: ['The carter from {them} comes on market day as usual, and is charged the usual toll.', 'In {them} they never learn how close it was.'],
  },
  [DK.Patronage]: {
    [K.Commission]: ['Strings and pegs go up in {them}, and children steal the pegs.', 'The first stone comes to {them} behind twenty oxen. Half the town walks beside it.'],
    [K.Levy]: ['The masons are paid by noon. By evening the tax-gatherers are at the doors, and people point at the scaffolding.'],
    [K.Placate]: ['The great families go home from the feast with heavier purses, and the master mason goes home with his drawings.'],
    [K.Retrench]: ['The treasury door is locked with three keys. The master mason rolls up his drawings and bows a little too low.', 'The steward counts it all once more, for the pleasure of it.'],
  },
  [DK.Disaster]: {
    [K.SendRelief]: ['The first carts reach {at} at night. People stand in the road and touch the sacks.', 'Grain goes out to {at} under the crown’s seal, and the seal is what they remember.'],
    [K.Endure]: ['In {at} they stop looking down the road after the ninth day.', 'A letter of sympathy is sent to {at}. It arrives in good condition.'],
    [K.Levy]: ['The tax-gatherers set out with orders to say what it is for. Not everyone believes them.'],
    [K.MoveCourt]: ['Clerks begin to load the archives onto carts. Nobody has yet dared to touch the throne.'],
  },
  [DK.Battle]: {
    [K.FightOn]: ['The dead are counted, the living are fed, and the tents come down before light.', 'The captains draw the next march in the dust with a stick.'],
    [K.RewardArmy]: ['Silver is thrown from a wagon. For one night no soldier can hear his general’s name for the singing.'],
    [K.RecallGeneral]: ['The general reads the letter twice, hands over his horse, and rides home on a borrowed one.'],
    [K.OfferTerms]: ['Our envoy rides into their camp in a clean cloak, and lets them look at it.'],
  },
  [DK.Match]: {
    [K.Arrange]: ['The dowry is packed under the eyes of two aunts and a notary.'],
    [K.Decline]: ['The portrait is sent back to {them}, with a kind letter and one corner bent.'],
  },
  [DK.Faith]: {
    [K.Embrace]: ['You kneel in the new house before them all. Behind you, one after another, the courtiers discover they were always believers.', 'The old high priest watches you walk past his door, and closes it.'],
    [K.KeepWays]: ['You light the old lamps as your forebears did. From across the square comes the singing of a much larger crowd.'],
  },
  [DK.AllianceSought]: {
    [K.SeekAlly]: ['Envoys leave for {them} with gifts, a map, and orders to point at the right part of it.'],
    [K.Decline]: ['The letter to {them} is written, sealed, and put in a drawer.'],
  },
  [DK.AllyCalls]: {
    [K.StayOut]: ['The envoys of {them} are given the best rooms, the best wine, and no answer.'],
    [K.JoinWar]: ['The treaty is carried out in front of the army, and the men cheer it, though few can read.'],
    [K.Renounce]: ['The treaty is burned in a brass dish. The envoys of {them} watch until it is ash.'],
  },
  [DK.General]: {
    [K.Honour]: ['He kneels for the chain of gold. When he stands, he looks at you a moment longer than he should.'],
    [K.Purge]: ['He is asked to supper at the palace, and comes without his sword.'],
    [K.Ignore]: ['In the barracks they are still singing about him. You have the window shut.'],
  },
  [DK.Recall]: {
    [K.RecallVictor]: ['The rider finds him within sight of their walls. He reads it, and looks at the walls for a while.'],
    [K.LetHimFinish]: ['No rider is sent. In the camp they broach a barrel, and drink to him first and to you second.'],
  },
  [DK.Overlord]: {
    [K.Pay]: ['The tribute goes out on eleven carts. The drivers know the road by heart.'],
    [K.KeepPaying]: ['The tribute goes out as always. This year their steward asks to see the palace, room by room.'],
    [K.Defy]: ['The tribute carts are sent, empty. Everyone in {cap} finds a reason to be on the wall the day after.'],
    [K.DefyWithAlly]: ['The carts go to {them} empty, and a second rider goes the other way at a gallop.'],
  },
  [DK.Plague]: {
    [K.Quarantine]: ['A chain is drawn across the harbour. Beyond it the ships wait, and somebody aboard is coughing.'],
    [K.MoveCourt]: ['The court leaves {at} at night, with rags round the wheels so that no one will hear.'],
    [K.Endure]: ['You are seen walking through {at} on foot. People step back, and then some of them bow.'],
  },
  [DK.Crop]: { [K.TakeUp]: ['The first sacks of seed are opened at court, and everyone has a handful to look at.'], [K.Ignore]: ['A trader takes his sample home again, and eats it on the way.'] },
  [DK.Idea]: { [K.Seek]: ['Six young people leave for {at} with letters, and with orders to ask everything twice.'], [K.Ignore]: ['The report from {at} is filed under curiosities.'] },
}
const ANY: Partial<Record<number, Lines>> = {
  [K.Strike]: ['The horns sound at first light. By noon the road to the border is dust from end to end.', 'You put your seal to one page, and ten thousand people change their plans.', 'The smiths of {cap} are paid double, and every one of them knows why.'],
  [K.MarchOn]: ['The levies go out by the south gate, singing for the first mile.', 'Every cart in {cap} is wanted for the army, and every carter has a bad back.', 'The captains kiss their children and quarrel about the order of march.'],
  [K.Placate]: ['Carts leave the treasury by the back gate, and by evening the loud are quieter.'],
  [K.Purge]: ['Before dawn there are boots on the stairs, and doors that do not open again.'],
  [K.Levy]: ['The tax-gatherers go out in pairs this year.', 'In every market the talk stops when the crown’s scales are carried in.'],
  [K.Borrow]: ['The lenders arrive in plain coats, look at the ceilings, and name their rate.', 'You sign for silver you will not live to repay.'],
  [K.RepudiateDebts]: ['The bonds go into the fire one by one. A lender’s clerk stands in the doorway with his hat in his hands.'],
  [K.Retrench]: ['The palace candles are cut in half, and the musicians are let go before supper.', 'The court eats off pewter this winter, and pretends to like it.'],
  [K.SuePeace]: ['A rider goes out under a white cloth.'],
  [K.SeekAlly]: ['Envoys ride out before the ink is dry, with gifts, and with your own ring to show.'],
  [K.Fortify]: ['Stone comes up the river, and every family owes the wall ten days.'],
  [K.Avenge]: ['Their treaty is nailed to a shield and carried at the head of the army.'],
  [K.CallBluff]: ['You laugh, for the envoys to hear, and send for your horse.'],
  [K.Renounce]: ['The treaty is burned in a brass dish while their envoy looks on.'],
  [K.Defy]: ['The tribute carts are sent, empty.'],
  [K.SeparatePeace]: ['Our tents are gone in the morning. In the ally’s camp somebody notices the quiet.'],
  [K.StandBy]: ['Our banner goes up beside theirs again, a little more torn than last year.'],
  [K.Settle]: ['Forty families load their ploughs. Someone’s grandmother refuses to get off the cart, and goes with them.'],
  [K.ExploreOn]: ['The ships go out again with twice the biscuit.'],
  [K.Stay]: ['The explorers tell it all once more in the tavern, and someone buys them a drink.'],
  [K.Reclaim]: ['You walk into the council unannounced and sit down in your own chair. It has been moved a little to one side.'],
  // the rival (his cards tell the rest themselves)
  // lane Z1: a war in the middle of it
  // lane Z2: coin and command
  // lane v11: what moves an ambition, and what a war leaves
  [K.AskTown]: ['The letter is one line long. The scribe asks whether to add a greeting, and you think about it.', 'The envoy is chosen for his voice.'],
  [K.BuyTown]: ['The chests are weighed twice, and the carts go out before it is light.', 'A price is written on a very small piece of paper, folded, and passed along.'],
  [K.HoldFair]: ['Forty carpenters and a man who says he has seen a fair are sent for.', 'The field is measured. The cow on it is asked to leave.'],
  [K.LowerTolls]: ['The law is read at the gates, and the toll-keeper is asked to read it again, slower.'],
  [K.NewAim]: ['You say it at dinner, and go on eating. By the second course they have all agreed that it was a silly idea.'],
  [K.TakeSilver]: ['The bill is made out by a clerk who lost an uncle, and he has a fine clear hand.'],
  [K.MendPeace]: ['Their prisoners are sent home on our horses, with a cheese.'],
  [K.PayWidows]: ['A list is read in every town. It takes longer in some than in others.'],
  [K.FaceDown]: ['You say it once, standing. Then you go in to dinner, and listen for horses.', 'Go home, you write, and nothing else, and sign it with the whole name.', 'The order is read out in the yard. Several lords look at the gate, and then at each other.'],
  [K.OpenChest]: ['The tables are laid in the street, because the hall is not long enough.', 'Every lord goes home with a deed, a horse, and a headache.'],
  [K.ArmLevies]: ['Eleven hundred spears arrive in carts, tied like asparagus.', 'The levies learn left and right. It takes until harvest.'],
  [K.TakeLoan]: ['The lenders count it out on your own table, and then ask you to count it too.', 'You sign. The youngest of them dries the ink with his sleeve.'],
  [K.PayLenders]: ['The paper burns with a green edge. The lenders wait until it is quite gone.'],
  [K.GiveCustoms]: ['Two clerks in plain coats take their seats at the harbour gate, and ask for a better lamp.'],
  [K.GrantRights]: ['It is read aloud in the great hall, all forty clauses, and nobody dares to sit down.', 'The lords sign in order of rank, after an hour about the order of rank.'],
  [K.PressOn]: ['The next levy is read out in the square. Nobody cheers, and nobody argues.', 'The smiths are told to go on. They had not stopped.', 'A letter goes to the army with one line in it: go on.'],
  [K.SeekTerms]: ['Three envoys ride out under a green branch, with their second-best horses.', 'The envoys ask what to say if {them} laughs. Wait until it stops, you tell them.', 'The scribes write the word peace in both spellings.'],
  [K.ChangeCaptain]: ['The seal of the army changes hands in a tent, before breakfast.', 'The old captain gives back the maps. Two are missing.', 'The new captain asks for boots, eight hundred pairs, before anything else.'],
  [K.HoldLine]: ['Carts come in from beyond the line all night, with beds and hens on them.', 'The line is drawn on the table in charcoal, and somebody’s village is under the thumb.', 'They dig. By the end of the week the ditch has a name.'],
  [K.HireMen]: ['They come over the hill singing in a language nobody here knows, and ask first about the pay.', 'The paid men camp outside the walls. The bakers move their stalls that way.', 'Their captain counts the silver twice, and salutes.'],
  [K.RansomOurs]: ['The chest goes over at noon by the ford, and he comes the other way, walking.', 'He asks for a bath, a horse and the news, in that order.', 'His mother has been told. She says it was too much.'],
  [K.SellTheirs]: ['He thanks the cook, and rides home on a borrowed horse.', 'The silver is weighed at the ford. It is a little short, and nobody says so.', 'The guard misses him: he played well.'],
  [K.PayRival]: ['A chest goes over the border by night. In the morning everyone knows what was in it.', 'Four mules leave by the north gate, walking the way mules walk under silver.', 'The steward asks which purse it should come from. All of them, you say.', 'You sign, and the envoys count it twice in front of you, moving their lips.', 'The coin goes out in flour barrels, so that the town need not see it. The town sees it.'],
  [K.YieldTown]: ['Our garrison marches out with its drums silent. The people stand in their doorways and do not wave.'],
  [K.Reprisal]: ['Thirty riders leave after dark, with rags round the hooves.', 'The captain asks how much smoke you want. Enough to be seen from their walls, you say.', 'Horses are led out by the kitchen gate, and the cook is told he saw nothing.', 'There is no moon tonight. Somebody checked.'],
  [K.Refuse]: ['The envoys are given back their gifts, still wrapped.', 'Their letter goes into the fire, and the envoys are shown the way to the stables.', 'You say one word, and the interpreter does not need to translate it.'],
  [K.OfferMatch]: ['A painter is sent for, and told to be kind about the nose.'],
  [K.Crush]: ['Soldiers move in, two to a house. The bakers are told to bake for them first.'],
  [K.Endure]: ['You go on with the day’s petitions: a wall, a well, two brothers and a cow. The clerks take courage from it.', 'You say that you will think about it, and everyone in the room knows what that means.'],
  [K.Ignore]: ['The matter is moved to the bottom of the pile.', 'The messenger waits in the yard until dark, and then goes home.'],
  [K.StayOut]: ['The horses are unsaddled again.'],
  [K.Decline]: ['The letter is answered politely, and at length, and says no.'],
  // the reign's aim
  [K.AimEndure]: ['You have the names of your forebears cut into the wall of the hall, and leave a long space under them.'],
  [K.AimUnify]: ['You have a map of the whole land painted on the floor of the hall, and walk on it.'],
  [K.AimFaith]: ['You go barefoot to the temple, in the rain, and the whole city sees it.'],
  [K.AimRiches]: ['You ask the steward how much there is, and then how much there could be. He sits down.'],
  [K.AimUnion]: ['You ask for the family trees of every neighbour, and a large table.'],
  [K.AimMonument]: ['You climb the hill above the city, and stay up there a long time looking at the place where nothing is.'],
}
const STORY: Lines = ['Nobody in the room speaks for a moment. Then everybody has somewhere to be.', 'The scribe writes it down, looks at it, and sprinkles the sand.', 'By nightfall it has been told in every kitchen in {cap}, a little differently in each.', 'You hear your own words repeated in the corridor, by someone who was not in the room.']
const LEFT: Lines = ['You leave the room, and the talk goes on behind the door without you.', 'You go hunting. When you come back, it is settled.', 'You nod, and someone else reaches for the seal.', 'The clerk looks at you, and then at the others, and writes down what the others say.']

/** The line for option `option` (DEFER_OPTIONS.defer: left to others) of decision d. Always the same for the same card and choice. */
export function reactionLine(h: History, d: number, option: number): string {
  const D = h.seat!.decisions, y = D.year[d], p = D.polity[d]
  const capital = (() => { const P = h.polities?.[p]; let c = -1; if (P) for (let i = 0; i < P.capitals.length; i++) if (P.capitalYears[i] <= y) c = P.capitals[i]; return c })()
  const story = isStoryKind(D.kind[d])
  const key = option === DEFER_OPTIONS.defer ? -1 : option === DEFER_OPTIONS.reclaim ? K.Reclaim : D.optKey[D.optStart[d] + option]
  const lines = key < 0 ? LEFT : ON[D.kind[d]]?.[key] ?? (story ? STORY : ANY[key]) ?? STORY
  // (the same answer given again does not read as the first)
  let n = 0
  for (let e = 0; e < d; e++) if (D.deferred?.[e] === 1 ? key < 0 : D.chosen[e] >= 0 && key >= 0 && (story ? isStoryKind(D.kind[e]) : D.optKey[D.optStart[e] + D.chosen[e]] === key)) n++
  const them = D.kind[d] === DK.Rival || D.kind[d] === DK.Ambition || story ? '' : subjectWord(h, D.kind[d], D.subject[d], y, p)
  const vars: Record<string, string> = { them: them || otherWord(h, D.subject[d], p), us: p >= 0 ? polityWord(h, p) : 'the realm', at: townWord(h, D.place[d], y), cap: capital >= 0 ? townWord(h, capital, y) : 'the capital' }
  const t = lines[n % lines.length].replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '')
  return t[0].toUpperCase() + t.slice(1)
}
