// network (lane z3, lane v10house): the answers each story at the door offers. A file of its own, with nothing of the simulation behind it: the act (door.ts) and the
// words (ui/seat/network) read the same table.
import { NetTaleId as T, SeatOptionKey as K } from '../../../contract.ts'
import type { NetTale } from '../../../contract.ts'

/** The answers a story's card offers: the option key and its number (4.. on the second card); doing nothing comes last (the watcher adds it). */
export function doorOptions(t: NetTale, second: boolean): [number, number][] {
  if (second) return t.id === T.General ? [[K.DoorDeal, 4], [K.DoorKind, 5]] : t.id === T.Name ? [[K.DoorSell, 4], [K.DoorDeal, 5]] : t.id === T.Strangers ? [[K.DoorTakeIn, 4], [K.DoorKeep, 5]] : []
  if (t.id >= T.Table) return houseOptions(t.id) // lane v10house
  switch (t.id) {
    case T.General: return [[K.DoorKind, 0], [K.DoorKeep, 1], [K.DoorSell, 2]]
    case T.Letter: return [[K.DoorKind, 0], [K.DoorKeep, 1], [K.DoorSell, 2]]
    case T.Heirs: return [[K.DoorBack, 0], [K.DoorBackOther, 1], [K.DoorDeal, 2]]
    case T.Name: return [[K.DoorSell, 0], [K.DoorDeal, 1], [K.DoorTakeIn, 2], [K.DoorKind, 3]]
    case T.Singer: return [[K.DoorTakeIn, 0], [K.DoorSell, 1], [K.DoorKind, 2]]
    case T.Street: return [[K.DoorTakeIn, 0], [K.DoorDeal, 1], [K.DoorAgainst, 2]]
    case T.Book: return [[K.DoorKeep, 0], [K.DoorAgainst, 1], [K.DoorKind, 2]]
    case T.Strangers: return [[K.DoorKind, 0], [K.DoorDeal, 1], [K.DoorAgainst, 2]]
    case T.Watcher: return [[K.DoorDeal, 0], [K.DoorKeep, 1], [K.DoorTakeIn, 2]]
    case T.Creditor: return [[K.DoorDeal, 0], [K.DoorSell, 1], [K.DoorAgainst, 2]]
    case T.Favour: return [[K.DoorSell, 0], [K.DoorKeep, 1]]
    case T.Wedding: return [[K.DoorSell, 0], [K.DoorKind, 1]]
  }
  return []
}
/** The same for the stories only one kind of house has (houseTales.ts). */
function houseOptions(id: number): [number, number][] {
  switch (id) {
    case T.Table: return [[K.DoorTakeIn, 0], [K.DoorSell, 1], [K.DoorKeep, 2]]
    case T.Summons: return [[K.DoorDeal, 0], [K.DoorKind, 1], [K.DoorAgainst, 2]]
    case T.Ward: return [[K.DoorTakeIn, 0], [K.DoorKind, 1], [K.DoorSell, 2]]
    case T.Rival: return [[K.DoorTakeIn, 0], [K.DoorDeal, 1], [K.DoorAgainst, 2]]
    case T.Doubt: return [[K.DoorKind, 0], [K.DoorTakeIn, 1], [K.DoorAgainst, 2]]
    case T.Gold: return [[K.DoorKind, 0], [K.DoorDeal, 1]]
    case T.Kin: return [[K.DoorKeep, 0], [K.DoorKind, 1], [K.DoorSell, 2]]
    case T.Grown: return [[K.DoorTakeIn, 0], [K.DoorKind, 1], [K.DoorSell, 2]]
    case T.Heir: return [[K.DoorAgainst, 0], [K.DoorTakeIn, 1], [K.DoorDeal, 2]]
    case T.Debts: return [[K.DoorDeal, 0], [K.DoorKeep, 1], [K.DoorAgainst, 2]] // lane v11
    case T.Guest: return [[K.DoorKind, 0], [K.DoorTakeIn, 1]]
    case T.Ruin: return [[K.DoorTakeIn, 0], [K.DoorKind, 1]]
  }
  return []
}
