// Written by scripts/scenarios.ts write: do not edit. The starts on the start page, and the daily's editions (daily.ts Edition).
import type { Edition } from './daily.ts'
import type { Pick } from './scenarios.ts'

export const SIX: readonly Pick[] = [
  {"theme":"child","v":6,"seed":42,"polity":6,"from":985,"span":60,"goal":{"kind":"house","need":60},"facts":{"towns":17,"people":5337,"age":3},"names":{"realm":"Dulecho","ruler":"King Sonevo III"},"tests":[23,100,23,23,23]},
  {"theme":"debt","v":6,"seed":11,"polity":0,"from":830,"span":30,"goal":{"kind":"debt","need":30},"facts":{"towns":46,"people":6680,"age":50,"debt":3.4},"names":{"realm":"Fulafan","ruler":"King Fupa"},"tests":[100,60,100,93,67]},
  {"theme":"giant","v":6,"seed":9,"polity":16,"from":1120,"span":80,"goal":{"kind":"stand","need":7},"facts":{"towns":14,"people":3288,"age":87,"foe":18,"times":3.5},"names":{"realm":"Eimolto","ruler":"King Voumoul","foe":"Shelokus"},"tests":[100,25,79,75,100]},
  {"theme":"last","v":6,"seed":65,"polity":7,"from":900,"span":100,"goal":{"kind":"regrow","need":6},"facts":{"towns":2,"people":591,"age":33,"peak":15,"peakYear":770},"names":{"realm":"Kizo","ruler":"King Wilir II"},"tests":[33,100,100,33,33]},
  {"theme":"yoke","v":6,"seed":42,"polity":4,"from":850,"span":80,"goal":{"kind":"free","need":10},"facts":{"towns":9,"people":1137,"age":48,"foe":3,"since":840,"times":4.9},"names":{"realm":"East Mekevalu","ruler":"King Enu II","foe":"Mekevalu"},"tests":[0,100,100,0,0]},
  {"theme":"strings","v":6,"seed":1,"polity":26,"from":700,"span":60,"goal":{"kind":"strings","need":4},"facts":{"towns":52,"people":13102,"foe":0},"names":{"realm":"Glakul","ruler":""},"tests":[50,100,50,100,75]},
]
export const EDITIONS: readonly Edition[] = [
{ from: '2026-12-25', pool: [
  {"theme":"child","v":6,"seed":42,"polity":6,"from":985,"span":60,"goal":{"kind":"house","need":60},"facts":{"towns":17,"people":5337,"age":3},"names":{"realm":"Dulecho","ruler":"King Sonevo III"},"tests":[23,100,23,23,23]},
  {"theme":"last","v":6,"seed":65,"polity":7,"from":900,"span":100,"goal":{"kind":"regrow","need":6},"facts":{"towns":2,"people":591,"age":33,"peak":15,"peakYear":770},"names":{"realm":"Kizo","ruler":"King Wilir II"},"tests":[33,100,100,33,33]},
  {"theme":"yoke","v":6,"seed":42,"polity":4,"from":850,"span":80,"goal":{"kind":"free","need":10},"facts":{"towns":9,"people":1137,"age":48,"foe":3,"since":840,"times":4.9},"names":{"realm":"East Mekevalu","ruler":"King Enu II","foe":"Mekevalu"},"tests":[0,100,100,0,0]},
  {"theme":"debt","v":6,"seed":11,"polity":0,"from":830,"span":30,"goal":{"kind":"debt","need":30},"facts":{"towns":46,"people":6680,"age":50,"debt":3.4},"names":{"realm":"Fulafan","ruler":"King Fupa"},"tests":[100,60,100,93,67]},
  {"theme":"giant","v":6,"seed":9,"polity":16,"from":1120,"span":80,"goal":{"kind":"stand","need":7},"facts":{"towns":14,"people":3288,"age":87,"foe":18,"times":3.5},"names":{"realm":"Eimolto","ruler":"King Voumoul","foe":"Shelokus"},"tests":[100,25,79,75,100]},
  {"theme":"lion","v":6,"seed":63,"polity":4,"from":749,"span":60,"goal":{"kind":"regrow","need":36},"facts":{"towns":24,"people":4022,"age":25},"names":{"realm":"Bowedan","ruler":"King Biden"},"tests":[89,100,100,86,100]},
  {"theme":"strings","v":6,"seed":1,"polity":26,"from":700,"span":60,"goal":{"kind":"strings","need":4},"facts":{"towns":52,"people":13102,"foe":0},"names":{"realm":"Glakul","ruler":""},"tests":[50,100,50,100,75]},
  {"theme":"child","v":6,"seed":314,"polity":1,"from":581,"span":60,"goal":{"kind":"house","need":60},"facts":{"towns":10,"people":5536,"age":6},"names":{"realm":"Lasetama","ruler":"King Meapesu II"},"tests":[100,100,100,72,100]},
  {"theme":"last","v":6,"seed":403,"polity":18,"from":900,"span":100,"goal":{"kind":"regrow","need":6},"facts":{"towns":2,"people":691,"age":36,"peak":14,"peakYear":885},"names":{"realm":"Orasnar","ruler":"King Kornor"},"tests":[33,100,33,33,83]},
  {"theme":"yoke","v":6,"seed":7,"polity":1,"from":670,"span":80,"goal":{"kind":"free","need":10},"facts":{"towns":10,"people":1374,"age":44,"foe":0,"since":660,"times":5.4},"names":{"realm":"Thotakor","ruler":"King Kothoi","foe":"Fowinlan"},"tests":[60,100,60,0,100]},
] },
]
