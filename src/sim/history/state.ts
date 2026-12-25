// Shared mutable state of a history run, plus the few primitive operations
// every system uses (found, abandon, log). Systems are plain functions over
// this state, run in a fixed order each year (see index.ts).

import type { FinanceState } from './finance/state.ts'
import type { SocietyState } from './society/state.ts'
import type { BeliefState } from './beliefs/state.ts' // beliefs:
import type { BarrierState } from './beliefs/barriers.ts' // barriers:
import type { OrdersState } from './orders/state.ts' // orders:
import type { LandmarksState } from './landmarks/state.ts' // landmarks: (lane N3c: the patronage order reads and begins works)
import type { DeferenceState } from './rulers/deference.ts' // rulers: deference
import type { AbandonCause as AbandonCauseT, EventType, HistoryEvent, JourneyKind, Structure, World } from '../../contract.ts'
import { AbandonCause, EventType as Ev, StructureType, TECH_FIELD_COUNT, TechField } from '../../contract.ts'
import type { Rng } from '../rng.ts'
import type { Terrain } from './terrain.ts'
import { PRODUCTIVITY } from './params.ts'
import type { Knowledge } from './knowledge.ts'
import type { KnowledgeDiag } from './index.ts'
import { createKnowledge, onFounded } from './knowledge.ts'
import type { SpeciesState } from './species.ts'
import { speciesOnFounded } from './species.ts'
import type { PolityState } from './polity/state.ts' // polities:
import type { GoodsState } from './goods/state.ts' // goods:
import type { DiseaseState } from './disease/state.ts' // disease:
import type { RulerState } from './rulers/state.ts' // rulers:
import type { BattleState } from './battles/state.ts' // battles:
import type { ReligionState } from './religion/state.ts' // religion:
import type { TourismState } from './tourism/state.ts' // tourism:
import type { NetworkState } from './network/state.ts' // lane sn0
import type { IdeasState } from './ideas/state.ts' // ideas:
import type { DisasterState } from './disasters/state.ts' // disasters:
import type { WhyRec } from './why.ts' // causes:
import type { GovState } from './government/state.ts' // governments:
import { whyAbandon } from './why.ts' // causes:

/** A recorded journey before it is sorted and flattened into `Journeys`. */
export interface JourneyRecord {
  departYear: number
  arriveYear: number
  from: number
  to: number
  size: number
  kind: JourneyKind
  /** Cell path, origin cell first, destination cell last. */
  path: number[]
}

export interface HistoryState {
  world: World
  terrain: Terrain
  year: number
  /**
   * Technology level of each people in each field (technology.ts): tech[people * TECH_FIELD_COUNT + field],
   * 1 at the start. Every effect of technology on a settlement reads its people's levels (techOf, productivityOf).
   */
  tech: Float64Array
  /** Voyages of settlement each people sent lately (decaying; voyages.ts adds, technology.ts decays): Seafaring activity. */
  voyageAcc: Float64Array

  // Settlements, struct-of-arrays indexed by id; `count` ids exist.
  count: number
  cell: Int32Array
  pop: Float64Array
  /** Food supply ratio in [0, 1] this year. */
  food: Float64Array
  /** Expected food (people fed) at an average harvest, this year. */
  expected: Float64Array
  /** Food actually produced this year (expected * harvest). */
  supply: Float64Array
  founded: Int32Array
  parent: Int32Array
  abandoned: Int32Array
  lastFamine: Int32Array
  /** Year before which the settlement sends no new group (after a failed search). */
  nextMigration: Int32Array
  /** Colonist searches in a row that found nowhere to go (each waits longer before the next). */
  migFails: Int32Array
  /** Year before which the settlement sends no new voyage of settlement (voyages.ts). */
  nextVoyage: Int32Array
  /** Structure id of the settlement's port / dam in use, or -1. */
  port: Int32Array
  dam: Int32Array
  /** Bit 1: became a town, bit 2: became a city (already logged). */
  milestone: Int32Array
  /** The people each settlement belongs to (its founding tribe's, inherited from its parent). */
  people: Int32Array
  /** Accumulated trade wealth (>= 0). */
  wealth: Float64Array
  /** Food multiplier from wealth and trade (1 = none), set by the trade system, used by the food system next year. */
  econ: Float64Array
  /** Smoothed net food imports (people fed a year; negative for exporters). */
  foodImport: Float64Array
  /** Share of the settlement's food that is fish and livestock (the rest is grain); recorded by the food system in land years. */
  fishFrac: Float64Array
  liveFrac: Float64Array
  /** Smoothed loads a year on the settlement's routes plus those passing through it. */
  through: Float64Array
  /** Ids of living settlements, ascending (expedition bases are not among them: see `outposts`). */
  living: number[]
  /** 1 for an expedition base (exploration.ts), per settlement. */
  outpost: Uint8Array
  /** Ids of living expedition bases, ascending. They do not farm, trade, grow or migrate; their parent supplies them. */
  outposts: number[]
  /** Founder settlement of each people (the original tribes, in founding order). */
  founders: number[]
  /** What each people knows and whom it has met (knowledge.ts); sized for the tribes before they are founded (setPeoples). */
  know: Knowledge
  /** What each settlement and people holds of the world's species, and their effects (species.ts); set before the tribes are founded. */
  sp: SpeciesState
  /** 1 once a landmass has had a settlement (for Landfall). */
  lmEver: Uint8Array
  /** Shadow-decision counters when measuring how knowledge changes decisions (stats harness only), else null. */
  knowDiag: KnowledgeDiag | null

  // Per cell.
  /** Living settlements per landmass (terrain.landmass ids). */
  lmLiving: Int32Array
  /** Living settlement on the cell, or -1. */
  occupant: Int32Array
  /** Living settlements within the exclusion radius; a cell can be settled only when 0. */
  nearCount: Int32Array
  /** Sum over living settlements of catchment weight * claim strength (population^0.75) on this cell. */
  claim: Float64Array
  /** Effective capacity this year at productivity 1: capFarm * (1 - yieldLoss * degradation) * farmMul + capFish. */
  effCap: Float64Array
  /** Cultivated fraction in [0, 1], and the target the food system set this year (consumed by the land-use system). */
  landUse: Float64Array
  landTarget: Float64Array
  /** Degradation in [0, 1]. */
  degradation: Float64Array
  /** Crowding (people / local food) of the settlements farming a cell, weighted by what they take: accumulated by the food system, averaged by the land-use system for degradation. */
  stressAcc: Float64Array
  landStress: Float64Array
  /** Travel cost of entering a cell this year (terrain cost, lowered on roads). */
  moveCost: Float64Array
  /** Road level in [0, 1] per cell. */
  road: Float64Array
  /**
   * Cells with land use, a use target or degradation (the only ones the land
   * systems visit), in insertion order, and a membership flag per cell.
   */
  active: Int32Array
  activeCount: number
  isActive: Uint8Array
  /** Farm multiplier from irrigation (> 1) and reservoirs (< 1); 1 elsewhere. Rebuilt when dams change. */
  farmMul: Float64Array
  /** 1 for coastal land within PORT.range sea hops of a port in use. Rebuilt when ports change. */
  portReach: Uint8Array
  /** True in years when the land systems run (every LAND.step years); the food system then records field targets. */
  landYear: boolean
  /** Set when a dam is built or lost, or a port lost, so derived fields get rebuilt. */
  damsDirty: boolean
  portsDirty: boolean
  structures: Structure[]

  /** Harvest multiplier per cell's weather region this year, looked up via weatherRegion. */
  weatherRegion: Uint16Array
  harvest: Float64Array

  events: HistoryEvent[]
  journeys: JourneyRecord[]
  rngMigration: Rng
  rngStructures: Rng

  // polities: the polity system's state (polity/state.ts), or null when it is switched off (every hook is then a no-op).
  pol: PolityState | null
  // goods: the goods system's state (goods/state.ts), or null when it is switched off (every hook is then a no-op).
  goods: GoodsState | null
  // finance: crown treasuries and loans (finance/state.ts), or null when HistoryOptions.finance is off (every hook is then a no-op).
  fin: FinanceState | null
  // society: classes, elites and the secular cycle (society/state.ts), or null when HistoryOptions.society is off (every hook is then a no-op).
  soc: SocietyState | null
  // beliefs: what states believe of each other (beliefs/state.ts), or null when HistoryOptions.beliefs is off (every hook is then a no-op).
  bel: BeliefState | null
  // barriers: communication barriers between states (beliefs/barriers.ts), or null unless HistoryOptions.barriers and beliefs are on.
  ib: BarrierState | null
  // disease: the disease system's state (disease/state.ts), or null when it is switched off (every hook is then a no-op).
  dz: DiseaseState | null
  // rulers: the rulers system's state (rulers/state.ts), or null when it (or the polity system) is off.
  rul: RulerState | null
  // governments: forms of government (government/state.ts), or null when HistoryOptions.governments (or the polity system) is off.
  gov: GovState | null
  // battles: the battles system's state (battles/state.ts), or null when it (or the polity system) is off.
  bat: BattleState | null
  // religion: the religion system's state (religion/state.ts), or null when it is switched off.
  rel: ReligionState | null
  // tourism: the tourism system's state (tourism/state.ts), or null when it is switched off (every hook is then a no-op).
  tz: TourismState | null
  // ideas: the ideas system's state (ideas/state.ts), or null when it is switched off (every hook is then a no-op).
  ideas: IdeasState | null
  // orders: the player's nudges (orders/state.ts), or null without orders (every hook is then a no-op).
  orders: OrdersState | null
  // landmarks: the landmarks system's state (landmarks/state.ts), or null when it is off. lane N3c: read by the patronage
  // order (orders/commission.ts: which great works a town has; the work it commissioned) and the seat's watcher; nothing else.
  lm: LandmarksState | null
  // disasters: natural shocks and climate (disasters/state.ts), or null when switched off (every hook is then a no-op).
  dx: DisasterState | null
  // rulers: deference per polity (rulers/deference.ts), or null until something feeds it (every effect is then a no-op).
  /** lane W1: the link version of the run's throne rules (presets.ts seatRulesOf; 0 in a bare state). */
  seatRules: number
  /** lane Y3: the realm a seat of link version 6 or later holds (seat/system.ts; -1 none, and in every other run). */
  seatHeld: number
  /** lane Y2: the seat's rival (seat/rival.ts; the seat state's own; null without a seat, and before link version 6). */
  rival: import('./seat/rival.ts').RivalState | null
  /** lane Z1: the seat's wars steered (seat/steer.ts; null without a seat, and before link version 7). */
  steer: import('./seat/steer.ts').SteerState | null
  /** lane Z2: what binds the seat's crown (seat/bind.ts; null without a seat, and before link version 7). */
  bind: import('./seat/bind.ts').BindState | null
  /** lane v11: what moves the seat's ambition, and its peaces (seat/aims.ts; null without a seat, and before link version 11). */
  aims: import('./seat/aims.ts').AimState | null
  defer: DeferenceState | null
  // network (lane sn0): a Network seat's shadow network (network/state.ts), or null for every other run (every hook is then a no-op).
  net: NetworkState | null
  // causes: the causal explorer's recorders (why.ts), or null when HistoryOptions.causes is off. Written only, never read by the sim.
  why: WhyRec | null
}

/**
 * The old global productivity curve (one level for everyone), kept as the calibration reference: a typical
 * well-connected people's technology follows it roughly (technology.ts), and the stats harness compares with it.
 */
export function productivityAt(year: number): number {
  const P = PRODUCTIVITY
  if (year <= P.easeYear) return 1 + P.linear * year + P.quad * year * year
  const y0 = P.easeYear
  const p0 = 1 + P.linear * y0 + P.quad * y0 * y0
  const slope = P.linear + 2 * P.quad * y0
  const d = year - y0
  return p0 + (slope * d) / (1 + d / P.easeSpan)
}

/** Technology level of settlement `id`'s people in `field` (see TechField). */
export function techOf(s: HistoryState, id: number, field: TechField): number {
  return s.tech[s.people[id] * TECH_FIELD_COUNT + field]
}

/** Farming productivity of settlement `id` (its people's Farming level): the multiplier on what its land yields. */
export function productivityOf(s: HistoryState, id: number): number {
  return s.tech[s.people[id] * TECH_FIELD_COUNT + TechField.Farming]
}

export function createState(world: World, terrain: Terrain, weatherRegion: Uint16Array, regionCount: number, rngMigration: Rng, rngStructures: Rng): HistoryState {
  const N = terrain.cellCount
  const cap = 256
  return {
    world, terrain, year: 0,
    tech: new Float64Array(0), // sized by setPeoples
    voyageAcc: new Float64Array(0),
    count: 0,
    cell: new Int32Array(cap),
    pop: new Float64Array(cap),
    food: new Float64Array(cap),
    expected: new Float64Array(cap),
    supply: new Float64Array(cap),
    founded: new Int32Array(cap),
    parent: new Int32Array(cap),
    abandoned: new Int32Array(cap),
    lastFamine: new Int32Array(cap),
    nextMigration: new Int32Array(cap),
    migFails: new Int32Array(cap),
    nextVoyage: new Int32Array(cap),
    port: new Int32Array(cap),
    dam: new Int32Array(cap),
    milestone: new Int32Array(cap),
    people: new Int32Array(cap),
    wealth: new Float64Array(cap),
    econ: new Float64Array(cap).fill(1),
    foodImport: new Float64Array(cap),
    fishFrac: new Float64Array(cap),
    liveFrac: new Float64Array(cap),
    through: new Float64Array(cap),
    living: [],
    outpost: new Uint8Array(cap),
    outposts: [],
    founders: [],
    know: null as unknown as Knowledge, // set by setPeoples before the tribes are founded
    sp: null as unknown as SpeciesState, // set (createSpecies) before the tribes are founded
    lmEver: new Uint8Array(terrain.landmassSize.length),
    knowDiag: null,
    lmLiving: new Int32Array(terrain.landmassSize.length),
    occupant: new Int32Array(N).fill(-1),
    nearCount: new Int32Array(N),
    claim: new Float64Array(N),
    effCap: Float64Array.from(terrain.capacity),
    landUse: new Float64Array(N),
    landTarget: new Float64Array(N),
    degradation: new Float64Array(N),
    stressAcc: new Float64Array(N),
    landStress: new Float64Array(N),
    moveCost: Float64Array.from(terrain.moveCost),
    road: new Float64Array(N),
    active: new Int32Array(N),
    activeCount: 0,
    isActive: new Uint8Array(N),
    farmMul: new Float64Array(N).fill(1),
    portReach: new Uint8Array(N),
    landYear: false,
    damsDirty: false,
    portsDirty: false,
    structures: [],
    weatherRegion,
    harvest: new Float64Array(regionCount).fill(1),
    events: [],
    journeys: [],
    rngMigration,
    rngStructures,
    pol: null, // polities: (set by index.ts when the system is on)
    goods: null, // goods: (set by index.ts when the system is on)
    fin: null, // finance: (set by index.ts when the system is on)
    soc: null, // society: (set by index.ts when the system is on)
    bel: null, // beliefs: (set by index.ts when the system is on)
    ib: null, // barriers: (set by index.ts when the system is on)
    dz: null, // disease: (set by index.ts when the system is on)
    rul: null, // rulers: (set by index.ts when the system is on)
    gov: null, // governments: (set by index.ts when the system is on)
    bat: null, // battles: (set by index.ts when the system is on)
    rel: null, // religion: (set by index.ts when the system is on)
    tz: null, // tourism: (set by index.ts when the system is on)
    ideas: null, // ideas: (set by index.ts when the system is on)
    orders: null, // orders: (set by index.ts when there are orders)
    lm: null, // landmarks: (set by index.ts when the system is on)
    dx: null, // disasters: (set by index.ts when the system is on)
    seatRules: 0, // lane W1 (index.ts sets it)
    seatHeld: -1, // lane Y3
    rival: null, // lane Y2 (index.ts sets it)
    steer: null, // lane Z1 (index.ts sets it)
    bind: null, // lane Z2 (index.ts sets it)
    aims: null, // lane v11 (index.ts sets it)
    defer: null, // rulers: deference (created when first fed)
    net: null, // network (lane sn0)
    why: null, // causes: (set by index.ts when HistoryOptions.causes is on)
  }
}

function grow<T extends Int32Array | Float64Array | Uint8Array>(a: T, size: number): T {
  const b = new (a.constructor as { new (n: number): T })(size)
  b.set(a)
  return b
}

function ensureCapacity(s: HistoryState, need: number): void {
  if (need <= s.cell.length) return
  let size = s.cell.length
  while (size < need) size *= 2
  s.cell = grow(s.cell, size)
  s.pop = grow(s.pop, size)
  s.food = grow(s.food, size)
  s.expected = grow(s.expected, size)
  s.supply = grow(s.supply, size)
  s.founded = grow(s.founded, size)
  s.parent = grow(s.parent, size)
  s.abandoned = grow(s.abandoned, size)
  s.lastFamine = grow(s.lastFamine, size)
  s.nextMigration = grow(s.nextMigration, size)
  s.migFails = grow(s.migFails, size)
  s.nextVoyage = grow(s.nextVoyage, size)
  s.port = grow(s.port, size)
  s.dam = grow(s.dam, size)
  s.milestone = grow(s.milestone, size)
  s.people = grow(s.people, size)
  s.wealth = grow(s.wealth, size)
  s.econ = grow(s.econ, size)
  s.foodImport = grow(s.foodImport, size)
  s.fishFrac = grow(s.fishFrac, size)
  s.liveFrac = grow(s.liveFrac, size)
  s.through = grow(s.through, size)
  s.outpost = grow(s.outpost, size)
}

export function logEvent(s: HistoryState, type: EventType, settlement: number, other: number, value: number): void {
  s.events.push({ year: s.year, type, settlement, other, value })
}

export function logJourney(s: HistoryState, j: JourneyRecord): void {
  s.journeys.push(j)
}

function markNear(s: HistoryState, cell: number, delta: number): void {
  const T = s.terrain
  for (let k = T.exclOff[cell]; k < T.exclOff[cell + 1]; k++) s.nearCount[T.exclCell[k]] += delta
}

/** True when a new settlement may be founded on `cell`. */
export function canSettle(s: HistoryState, cell: number): boolean {
  return s.terrain.habitable[cell] === 1 && s.nearCount[cell] === 0 && s.occupant[cell] < 0
}

/** Sets the number of peoples (the tribes about to be founded) and creates their knowledge; every level of technology starts at 1. */
export function setPeoples(s: HistoryState, count: number): void {
  s.know = createKnowledge(s, count)
  s.tech = new Float64Array(count * TECH_FIELD_COUNT).fill(1)
  s.voyageAcc = new Float64Array(count)
}

/**
 * Founds a settlement this year and logs it (and Landfall on a landmass nobody settled before,
 * unless it is an original tribe). Its people is its parent's, or a new one for an original tribe.
 * It holds its parent's species (an original tribe its cradle's founding set; species.ts).
 * It looks around (knowledge.ts), which may make first contact. Returns its id. Ids ascend, so `living` stays sorted.
 * An expedition base (`outpost`) joins `outposts` instead of `living` and does not count toward its landmass's living settlements.
 */
export function found(s: HistoryState, cell: number, pop: number, parent: number, outpost = false): number {
  const id = s.count
  ensureCapacity(s, id + 1)
  s.count = id + 1
  s.cell[id] = cell
  s.pop[id] = pop
  s.food[id] = 1
  s.expected[id] = pop
  s.supply[id] = pop
  s.founded[id] = s.year
  s.parent[id] = parent
  s.abandoned[id] = -1
  s.lastFamine[id] = -1000000
  s.nextMigration[id] = 0
  s.migFails[id] = 0
  s.nextVoyage[id] = 0
  s.port[id] = -1
  s.dam[id] = -1
  s.milestone[id] = 0
  s.wealth[id] = 0
  s.econ[id] = 1
  s.foodImport[id] = 0
  s.fishFrac[id] = 0
  s.liveFrac[id] = 0
  s.through[id] = 0
  s.outpost[id] = outpost ? 1 : 0
  if (parent >= 0) s.people[id] = s.people[parent]
  else { s.people[id] = s.founders.length; s.founders.push(id) }
  const lm = s.terrain.landmass[cell]
  if (outpost) s.outposts.push(id)
  else { s.living.push(id); s.lmLiving[lm]++ }
  s.occupant[cell] = id
  markNear(s, cell, 1)
  logEvent(s, Ev.Founded, id, parent, pop)
  if (!s.lmEver[lm]) {
    s.lmEver[lm] = 1
    if (parent >= 0) logEvent(s, Ev.Landfall, id, parent, s.terrain.landmassSize[lm])
  }
  speciesOnFounded(s, id)
  onFounded(s, id)
  return id
}

/** Builds a structure for settlement `owner` this year, logs it and returns its id. */
export function build(s: HistoryState, owner: number, type: StructureType, cell: number): number {
  const id = s.structures.length
  s.structures.push({ id, type, cell, settlement: owner, builtYear: s.year, lostYear: -1 })
  if (type === StructureType.Port) s.port[owner] = id // (the structure system extends port reach)
  else { s.dam[owner] = id; s.damsDirty = true }
  logEvent(s, Ev.Built, owner, id, type)
  return id
}

/** A structure falls out of use this year (owner abandoned, or too small to keep it up); logs it. */
export function loseStructure(s: HistoryState, id: number): void {
  const st = s.structures[id]
  st.lostYear = s.year
  if (st.type === StructureType.Port) { s.port[st.settlement] = -1; s.portsDirty = true }
  else { s.dam[st.settlement] = -1; s.damsDirty = true }
  logEvent(s, Ev.StructureLost, st.settlement, id, st.type)
}

/** Abandons a settlement this year (the caller removes it from `living`, or from `outposts`); its structures fall out of use. */
export function abandon(s: HistoryState, id: number, cause: AbandonCauseT = AbandonCause.Dwindled): void {
  logEvent(s, Ev.Abandoned, id, -1, s.pop[id])
  if (s.why !== null) whyAbandon(s.why, s.events.length - 1, cause) // causes: (the cause is recorded only)
  s.abandoned[id] = s.year
  s.pop[id] = 0
  s.food[id] = 0
  s.wealth[id] = 0
  s.through[id] = 0
  s.foodImport[id] = 0
  s.occupant[s.cell[id]] = -1
  if (!s.outpost[id]) s.lmLiving[s.terrain.landmass[s.cell[id]]]--
  markNear(s, s.cell[id], -1)
  if (s.port[id] >= 0) loseStructure(s, s.port[id])
  if (s.dam[id] >= 0) loseStructure(s, s.dam[id])
}
