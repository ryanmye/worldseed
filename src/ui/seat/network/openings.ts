// network (lane z3, link version 7): other openings for the stories at the door (door.ts has the first of each), so that a second game, or a second visit
// in one game, does not begin with the same words. Every opening must fit the same answers: the tablecloth, the letter, the two books, the notebook.
import { NetTaleId as T } from '../../../contract.ts'
import type { NetTale } from '../../../contract.ts'

export interface Cast { x: string; age: number; o: string; y: string; yo: string; q: string; town: string; foe: string; a: string; b: string; aa: number; ba: number; from: string; now: string; ruler: string; house: string }
type Say = (c: Cast, t: NetTale, who: string) => string
const cap = (t: string): string => (t ? t[0].toUpperCase() + t.slice(1) : t)

/** The other openings of each story's first card. */
export const OPENINGS: Record<number, readonly Say[]> = {
  [T.General]: [
    (c, t, who) => t.foe >= 0
      ? `${c.x}, ${c.age}, ${who || `${c.o} of ${c.q}`}, came in alone and asked for a table by the wall. The drums for the war on ${c.foe} beat at dawn. By midnight the salt cellar was a fortress, the spoons were cavalry, and the tablecloth had arrows on it.`
      : `The cook calls it the siege of table nine. ${c.x}, ${c.age}, ${who || `${c.o} of ${c.q}`}, has nobody to fight, and fights them here, on a clean tablecloth, in mustard. At the bottom, in the same mustard, is a list of the officers who have not been paid.`,
    (c, t, who) => t.foe >= 0
      ? `“They will expect us at the ford,” ${c.x} tells the soup. ${cap(c.x)}, ${c.age}, ${who || `${c.o} of ${c.q}`}, leads the army against ${c.foe} this week, has not slept for three days, and has explained the whole of it to us. Some of it is now written on the tablecloth.`
      : `${c.x}, ${c.age}, ${who || `${c.o} of ${c.q}`}, drinks to absent friends, and has a good many. When the names ran out, the pen came out, and our tablecloth now says what the army thinks of the crown, in order, with sums.`,
  ],
  [T.Letter]: [
    (c) => `The room at the top of the stairs was paid for a week, and the week is over. The guest, a pilgrim with bad lungs, will not be needing it. Under the pillow lay a letter for ${c.x}, ${c.o} of ${c.q}, sealed twice, with nobody’s name on the back.`,
    (c) => `A pilgrim put a letter in our cook’s hand, said “not the door, the hand”, and was dead before the soup was hot. It is for ${c.x}, ${c.o} of ${c.q}. It smells of incense and horses, and the wax is still soft at one edge.`,
  ],
  [T.Heirs]: [
    (c) => `The rain drove them in, one after the other. ${c.a}, ${c.aa}, stands first in line for the crown of ${c.q}, and took the bench by the fire. ${c.b}, ${c.ba}, stands second, and dripped. There is one bench. The fiddler has stopped in the middle of a bar.`,
    (c) => `Both had booked the good table under a false name, and it was the same false name. So ${c.a}, ${c.aa}, whom the law would crown in ${c.q}, and ${c.b}, ${c.ba}, whom it would have to be talked into, are looking at each other over one candle and one menu.`,
  ],
  [T.Name]: [
    (c) => `${c.x}, ${c.age}, has staked the horses, the orchard and the spoons, in that order. What is left is a surname that ${c.town} has taken its hat off to for two hundred years. ${c.x} lays it on the table like a card, and asks what it is good for.`,
    (c) => `The bill of ${c.x}, ${c.age}, fills a book of its own. The grandfather gave ${c.town} its fountain; the grandchild has given us eleven promises and a watch that does not go. Tonight ${c.x} has come to settle, one way or another, and has put on the good coat to do it.`,
  ],
  [T.Singer]: [
    (c) => `When ${c.x}, ${c.age}, sings the one about the miller, carters weep, and carters order. ${cap(c.ruler)} heard it last night from a closed coach outside the ${c.house} at ${c.town}. This morning the steward came, and admired the ceiling, and asked what a voice like that costs.`,
    (c) => `There is a coach outside with its curtains drawn, and a steward inside with his hat on his knees. The court of ${c.ruler} is dull this year, he says. Our ${c.house} at ${c.town} is not, and that is the doing of ${c.x}, ${c.age}, who is pretending not to listen.`,
  ],
  [T.Street]: [
    (c) => `Last week it was a saddler’s. Tonight there are lamps in the window, and ${c.x}, ${c.age}, at the door, calling our guests by name. ${cap(c.town)} has discovered that it was always curious about the other side of the street.`,
    (c) => `${c.x}, ${c.age}, came over with a cake, as a good neighbour does, and stayed to count our tables. The new house opens opposite ours in ${c.town} on market day. The cake was excellent. That is what worries the cook.`,
  ],
  [T.Book]: [
    (c) => `Somebody has left a ledger in our coal cellar, and has come back for it, and then has sat down on the coal and wept. The clerk works in the treasury of ${c.q}. The ledger is the true one. The one that ${c.ruler} sees was written by ${c.x}, the treasurer, who has a gift for it.`,
    (c) => `“It is only sums,” says the clerk from the treasury of ${c.q}, for the fourth time. It is two books of sums, for the same year, in which the same harvest was sold twice. Both are in the hand of ${c.x}, the treasurer. ${cap(c.ruler)} has seen one of them.`,
  ],
  [T.Strangers]: [
    (c) => `The road from ${c.from} has been full since it fell to ${c.now}. Most of them go on. ${c.x}, ${c.age}, who kept the inn there, has stopped at our door in ${c.town} with four children asleep on one mule. Two streets away an officer with a list is asking who came in tonight.`,
    (c) => `They asked for work, not for soup, and that is how we knew they had eaten nothing. ${c.x}, ${c.age}, had an inn at ${c.from} until ${c.now} took the town. The officer at the gate of ${c.town} pays a coin a name, and there are five names here.`,
  ],
  [T.Watcher]: [
    (c) => `The quiet guest in the corner has had the same cup for three weeks. ${c.x}, ${c.age}, counts our visitors for the crown, and is not good at it. Tonight ${c.x} came to the counter, put the notebook down, and asked how one spells “suspicious”.`,
    (c) => `We have a spy, and the spy has a cold. ${c.x}, ${c.age}, has sat in the draught of our ${c.house} at ${c.town} since the first frost, for the crown, at half pay. The cook has begun to send over broth. Today the notebook came back with the bowl.`,
  ],
  [T.Creditor]: [
    (c) => `It is an odd thing to meet all one’s debts in one coat. ${c.x}, ${c.age}, has bought every one of them in ${c.town}, at a discount, and has them in the left pocket. In the right one is a purse. ${c.x} pats first the one, and then the other.`,
    (c) => `The wine merchant was sorry, the candle maker was sorry, and both had sold our bills to ${c.x}, ${c.age}, who is not sorry at all. ${c.x} has taken the table by the stairs at ${c.town}, and would like to talk about the future.`,
  ],
  [T.Favour]: [
    (c, t) => `A knock at the kitchen door, after closing. ${c.x}, ${c.age}, has a small chest under a large cloak, and wants it to be somewhere else until next market day. The purse that comes with it is heavier than the chest.${t.who2 >= 0 ? ` On the lid somebody has scratched out the mark of ${c.y}, the ${c.yo}, and not very well.` : ''}`,
    (c, t) => `“You have a dry cellar and no curiosity,” says ${c.x}, ${c.age}. “I have heard both praised.” There is a bundle to be kept for one week, and coin on the table before the question has been asked.${t.who2 >= 0 ? ` One corner has come open, and shows the ribbon that ${c.y}, the ${c.yo}, ties around private letters.` : ''}`,
  ],
  [T.Wedding]: [
    (c) => `The bride’s aunt and the groom’s uncle have not agreed about anything since spring, and this morning they agreed that the barn was unsafe. It fell at noon. ${c.x}, ${c.age}, father of somebody, stands in our empty house at ${c.town} and asks how many it holds.`,
    (c) => `There are fiddlers in the yard, and nobody has sent for them. Behind them comes ${c.x}, ${c.age}, and behind ${c.x} comes most of ${c.town}, in its good shoes: a wedding, turned out of the inn by a burst pipe, looking for a floor.`,
  ],
}

/** The other openings of the second cards. */
export const RETURNS: Record<number, readonly Say[]> = {
  [T.General]: [(c, t) => t.chose === 0
    ? `${c.x} has not touched a drop in our house since ${t.year}, and comes every month all the same. Tonight ${c.x} stays until the chairs are up. “You had me on a plate that night,” says ${c.x}, “and you sent me home in a cart. I have been trying to find out why.”`
    : `Somebody has offered our laundry a year’s wages for one old tablecloth. The laundry was offended, and told us. ${c.x} is ${c.o} of ${c.q} still, and it seems has started to remember ${t.year}.`],
  [T.Name]: [(c, t) => `A stranger with a brown face and a good hat asks for the worst table we have, and laughs when we find it. It is ${c.x}, whose debt went into the fire in ${t.year}. There were islands, and then there was cinnamon. ${c.x} would like to pay for the evening, and for that other one.`],
  [T.Strangers]: [(c, t) => `The clock from ${c.from} has struck the wrong hours in our attic since ${t.year}. Today ${c.x}, ${c.age}, took it down, and packed it. ${cap(c.now)} has better things to do than to guard one small town, and an inn with a good stove is standing empty there. “Tell me what you need,” says ${c.x}.`],
}

/**
 * lane v8a (link version 8): one more thing seen at the door, a sentence that fits every opening of its story. Which opening and which sentence is told
 * follows the world, the town and the kind of house (door.ts), so that a second game does not tell a story in the words of the first.
 */
export const DETAILS: Record<number, readonly ((c: Cast) => string)[]> = {
  [T.General]: [
    (c) => `The sword is in our umbrella stand, and ${c.x} has forgotten it twice.`,
    () => 'A boy waits outside with two horses, and has been told to say that he is waiting for a dentist.',
    () => 'The fiddler, who served, corrected a detail, and was promoted.',
    () => 'The laundry has come to look, and says that it will not come out.',
  ],
  [T.Letter]: [
    () => 'The cook thinks it is about money. The fiddler thinks it is about love. They have a bet on.',
    () => 'The priest has asked, in passing, whether anything was found.',
    () => 'We have put it behind the flour, where nobody looks, and everybody has looked.',
    () => 'It is not heavy, for something that so many people have now carried.',
  ],
  [T.Heirs]: [
    () => 'Each has brought two friends, and the friends have already found something to argue about.',
    () => 'The cook wishes to know whether to hide the good plates.',
    () => 'Somebody at the bar is taking bets, quietly, and in small coin.',
    () => 'They have the same way of holding a spoon, and would hate to be told.',
  ],
  [T.Name]: [
    () => 'The other players have gone home, out of tact, and taken their winnings.',
    () => 'There is an aunt, it seems, who must on no account hear of it.',
    () => 'The dog has come too. The dog is not part of the offer.',
    () => 'The signet ring has been off and on all evening, and does not quite come off.',
  ],
  [T.Singer]: [
    () => 'In the kitchen they have stopped washing up, in order to hear.',
    () => 'The regulars have been told nothing, and are already angry.',
    () => 'The purse is on the bar, and everyone is being careful not to look at it.',
    () => 'There would be a pension in it, and a room with a stove.',
  ],
  [T.Street]: [
    () => 'Their fiddler is worse than ours. It has been noted with relief.',
    () => 'Our own cook was seen there on Tuesday, and says that it was to look at the ceiling.',
    () => 'They give a free pickle with every cup, which is hard to answer.',
    () => 'The cat has already moved.',
  ],
  [T.Book]: [
    () => 'It is raining, and the ink of the second one runs.',
    () => 'The clerk has a mother, a small room, and a very good memory for numbers.',
    () => 'Somebody at the treasury will count the shelves on Monday.',
    () => 'We gave the clerk soup. The spoon could be heard against the bowl.',
  ],
  [T.Strangers]: [
    () => 'The smallest one has asked our cat its name, and been told.',
    () => 'They have offered to pay, in the coin of a town that no longer strikes any.',
    () => 'The neighbours have closed their shutters, and are standing behind them.',
    () => 'The eldest has already begun to dry our glasses.',
  ],
  [T.Watcher]: [
    (c) => `The last page says only: “${c.town}. Fish again.”`,
    () => 'We are described in it as “cheerful, possibly on purpose”.',
    () => 'There is a drawing of the cook, which the cook would like to have.',
    () => 'Half of the names in it are spelled wrongly, and one of them is ours.',
  ],
  [T.Creditor]: [
    () => 'The roof, which is among the things not paid for, has chosen tonight to drip.',
    () => 'The baker has sent a boy to say that it was nothing personal.',
    (c) => `${c.x} has asked for a second cushion, and was given one.`,
    () => 'The sum is written on a card, and the card is face down.',
  ],
  [T.Favour]: [
    () => 'The dog, who likes everybody, has gone to lie down in another room.',
    () => 'Nobody has asked for a receipt, and nobody has offered one.',
    () => 'There is snow on the cloak, and it has not snowed here.',
    () => 'The coin is new, all of one year, and has not been counted.',
  ],
  [T.Wedding]: [
    () => 'The ox has come in by the front door, on a plank, and is much admired.',
    () => 'The bride has taken charge of the chairs, and of us.',
    () => 'Two of the guests are magistrates, and one is already dancing.',
    () => 'There is a cake, which has lost a storey on the way.',
  ],
}
/** The same for the second cards. */
export const LATER: Record<number, readonly ((c: Cast) => string)[]> = {
  [T.General]: [() => 'The fiddler has been sent to tune something in the cellar.', () => 'It is the same table, and the same wine.', () => 'Neither of us has mentioned gravy.'],
  [T.Name]: [() => 'There is a parrot, who says “Pay the man”, and will not be stopped.', () => 'The old debt, it turns out, was remembered to the mark.', () => 'The good coat is a new one, and fits.'],
  [T.Strangers]: [() => 'The cat is not going, and has been told so.', () => 'The children speak as we do now, and have to be translated.', () => 'The cook has packed them bread for a week, and denies it.'],
}

/** What the crown is sent to look for, in the watcher’s notebook. */
export const HARES: readonly string[] = ['a bishop with a wooden leg', 'a dwarf who speaks to nobody but horses', 'a society of left-handed bakers']
/** What a search finds in rooms that have been emptied. */
export const CHEESE: readonly string[] = ['cheese', 'a cat and seven kittens', 'the magistrate’s own umbrella', 'forty jars of plums, and counted them', 'a choir, rehearsing']
