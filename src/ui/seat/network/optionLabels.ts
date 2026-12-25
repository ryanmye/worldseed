// (a file of its own: seatFormat.ts reads it while it loads, and words.ts and seatFormat.ts import each other, so whichever of the two a page
// loaded first decided whether the table was there yet)
import { SeatOptionKey as K } from '../../../contract.ts'

/** The button word of each option key (the card names the town, the person, the price). */
export const NET_OPTION_LABEL: Record<number, string> = {
  [K.OpenHouse]: 'Open a house', [K.OpenAbroad]: 'Open a house abroad', [K.PlaceInformer]: 'Place an informer at court', [K.BuyOfficial]: 'Offer them a purse',
  [K.RemoveRuler]: 'Have the ruler removed', [K.LieLow]: 'Lie low', [K.Bide]: 'Bide our time', [K.BuySilence]: 'Buy silence', [K.CloseHouse]: 'Close a house',
  [K.SellWord]: 'Sell the word', [K.KeepWord]: 'Keep it to ourselves', [K.UseWord]: 'Use it: look over the court', [K.PutForward]: 'Put our own forward',
  [K.LetOfficeGo]: 'Let the office go', [K.PayInformer]: 'Pay them', [K.DropInformer]: 'Let them go', [K.PullWar]: 'Lead the realm to war',
  [K.PullPeace]: 'Have the realm make peace', [K.PullCalm]: 'Calm the towns', [K.PullLevy]: 'Raise a levy, and take our share', [K.DropOfficial]: 'Stop an official’s stipend',
  [K.LookOver]: 'Look over the officials', [K.TurnTo]: 'Turn to another realm', [K.EmptyRooms]: 'Empty its back rooms', [K.SaveThem]: 'Get them out', [K.CutLoose]: 'Cut them loose',
  [K.MindFamily]: 'Look after their family', [K.PromiseThem]: 'Promise it', [K.RefuseThem]: 'Refuse', [K.SendAway]: 'Send them away for a while', [K.HoldThem]: 'Hold them to it',
  [K.GiveMaster]: 'Give them a master', [K.Flee]: 'Leave the realm', [K.PullHeir]: 'Name the heir', [K.CoverTraces]: 'Cover our traces', [K.FillCourt]: 'Fill the court while it grieves',
  [K.StandBehind]: 'Stand behind the new ruler', [K.KeepAway]: 'Keep away from the palace', [K.TakeSpoils]: 'Take our share of the spoils', [K.LeaveSpoils]: 'Leave the spoils to the realm',
  [K.SendForThem]: 'Send for those who got away', [K.GoHome]: 'Go home', [K.MakeLife]: 'Make a life here', [K.NoOne]: 'None of them', [K.Approach]: 'Get to know an official', [K.OfferWant]: 'Offer them what they want', [K.LeanOn]: 'Lean on their weakness',
  // lane z3 (the card's own words name the person and the matter)
  [K.DoorKind]: 'Do them a kindness', [K.DoorKeep]: 'Keep what we learned', [K.DoorSell]: 'Turn it into coin', [K.DoorDeal]: 'Make a bargain', [K.DoorTakeIn]: 'Take them in', [K.DoorAgainst]: 'Act against them',
  [K.PullAlly]: 'Call an ally into the war', [K.PullBuild]: 'Have the crown build',
  [K.DoorBack]: 'Back the first in line', [K.DoorBackOther]: 'Back the other one', [K.GreatEvening]: 'Give a great evening', [K.GoodName]: 'Pay for something for the town', [K.OriginHouse]: 'A merchant house', [K.OriginOrder]: 'A hidden order', [K.OriginDuke]: 'A great noble house',
}
