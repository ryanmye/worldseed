// Written by scripts/scenarios.ts write: do not edit. The starts on the start page, and the daily's editions (daily.ts Edition).
import type { Edition } from './daily.ts'
import type { Pick } from './scenarios.ts'

export const SIX: readonly Pick[] = [
  {"theme":"child","v":7,"seed":401,"polity":1,"from":981,"span":60,"goal":{"kind":"house","need":60},"facts":{"towns":48,"people":8563,"age":9,"crowned":982},"names":{"realm":"Layopon","ruler":"King Yorpat"},"tests":[5,52,88,100,100]},
  {"theme":"debt","v":7,"seed":11,"polity":0,"from":830,"span":30,"goal":{"kind":"debt","need":30},"facts":{"towns":46,"people":6680,"age":50,"debt":3.4},"names":{"realm":"Fulafan","ruler":"King Fupa"},"tests":[77,60,100,77,77]},
  {"theme":"giant","v":7,"seed":9,"polity":16,"from":1120,"span":80,"goal":{"kind":"stand","need":7},"facts":{"towns":14,"people":3288,"age":87,"foe":18,"times":3.5},"names":{"realm":"Eimolto","ruler":"King Voumoul","foe":"Shelokus"},"tests":[75,100,93,100,100]},
  {"theme":"last","v":7,"seed":63,"polity":8,"from":910,"span":100,"goal":{"kind":"regrow","need":6},"facts":{"towns":2,"people":592,"age":56,"peak":24,"peakYear":730},"names":{"realm":"East Bowedan","ruler":"King Skichel VI"},"tests":[50,100,50,50,33]},
  {"theme":"yoke","v":7,"seed":42,"polity":4,"from":850,"span":80,"goal":{"kind":"free","need":10},"facts":{"towns":9,"people":1137,"age":48,"foe":3,"since":840,"times":4.9},"names":{"realm":"East Mekevalu","ruler":"King Enu II","foe":"Mekevalu"},"tests":[0,100,0,100,100]},
  {"theme":"strings","v":7,"seed":23,"polity":11,"from":600,"span":60,"goal":{"kind":"strings","need":4},"facts":{"towns":59,"people":4545,"foe":0},"names":{"realm":"Eshalo","ruler":""},"tests":[50,100,50,100,0]},
]
/** The starts the page had before: a link of theirs still opens, and is told against its own test reigns. */
export const BEFORE: readonly Pick[] = [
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
{ from: '2026-12-29', pool: [
  {"theme":"last","v":7,"seed":14,"polity":2,"from":800,"span":100,"goal":{"kind":"regrow","need":6},"facts":{"towns":2,"people":1833,"age":18,"peak":27,"peakYear":780},"names":{"realm":"Slorasi","ruler":"King Solren III"},"tests":[17,100,33,33,33]},
  {"theme":"strings","v":7,"seed":23,"polity":11,"from":600,"span":60,"goal":{"kind":"strings","need":4},"facts":{"towns":59,"people":4545,"foe":0},"names":{"realm":"Eshalo","ruler":""},"tests":[50,100,50,100,0]},
  {"theme":"child","v":7,"seed":401,"polity":1,"from":981,"span":60,"goal":{"kind":"house","need":60},"facts":{"towns":48,"people":8563,"age":9,"crowned":982},"names":{"realm":"Layopon","ruler":"King Yorpat"},"tests":[5,52,88,100,100]},
  {"theme":"yoke","v":7,"seed":63,"polity":3,"from":550,"span":80,"goal":{"kind":"free","need":10},"facts":{"towns":9,"people":2145,"age":68,"foe":0,"since":540,"times":3.7},"names":{"realm":"Vosle","ruler":"King Sansosh","foe":"Thupoune"},"tests":[0,100,0,0,100]},
  {"theme":"giant","v":7,"seed":21,"polity":15,"from":940,"span":80,"goal":{"kind":"stand","need":9},"facts":{"towns":17,"people":1896,"age":48,"foe":0,"times":5.7},"names":{"realm":"Ogute","ruler":"King Kepo II","foe":"Ikepeso"},"tests":[15,100,64,100,14]},
  {"theme":"lion","v":7,"seed":75,"polity":5,"from":601,"span":60,"goal":{"kind":"regrow","need":29},"facts":{"towns":19,"people":3023,"age":21},"names":{"realm":"South Sora","ruler":"King Shertil"},"tests":[90,93,97,100,86]},
  {"theme":"last","v":7,"seed":65,"polity":7,"from":960,"span":100,"goal":{"kind":"regrow","need":6},"facts":{"towns":2,"people":691,"age":26,"peak":15,"peakYear":770},"names":{"realm":"Kizo","ruler":"King Ate III"},"tests":[33,100,33,33,33]},
  {"theme":"strings","v":7,"seed":7,"polity":4,"from":660,"span":60,"goal":{"kind":"strings","need":4},"facts":{"towns":21,"people":7002,"foe":0},"names":{"realm":"Fowinlan","ruler":""},"tests":[100,50,50,75,0]},
  {"theme":"child","v":7,"seed":5,"polity":1,"from":565,"span":60,"goal":{"kind":"house","need":60},"facts":{"towns":18,"people":1908,"age":6,"crowned":566},"names":{"realm":"Saumabu","ruler":"King Rale"},"tests":[13,7,13,100,37]},
  {"theme":"yoke","v":7,"seed":314,"polity":2,"from":500,"span":80,"goal":{"kind":"free","need":10},"facts":{"towns":17,"people":2285,"age":52,"foe":0,"since":494,"times":2.7},"names":{"realm":"East Yalawupor","ruler":"King Trita","foe":"Yalawupor"},"tests":[0,100,100,100,0]},
  {"theme":"last","v":7,"seed":71,"polity":0,"from":500,"span":100,"goal":{"kind":"regrow","need":6},"facts":{"towns":2,"people":2254,"age":24,"peak":17,"peakYear":480},"names":{"realm":"Tenfili","ruler":"King Tuzes"},"tests":[33,100,33,33,8]},
  {"theme":"strings","v":7,"seed":26,"polity":32,"from":600,"span":60,"goal":{"kind":"strings","need":4},"facts":{"towns":21,"people":4667,"foe":0},"names":{"realm":"Urun","ruler":""},"tests":[100,100,50,100,0]},
  {"theme":"giant","v":7,"seed":9,"polity":16,"from":1120,"span":80,"goal":{"kind":"stand","need":7},"facts":{"towns":14,"people":3288,"age":87,"foe":18,"times":3.5},"names":{"realm":"Eimolto","ruler":"King Voumoul","foe":"Shelokus"},"tests":[75,100,93,100,100]},
  {"theme":"child","v":7,"seed":2024,"polity":0,"from":590,"span":60,"goal":{"kind":"house","need":60},"facts":{"towns":18,"people":5878,"age":7,"crowned":591},"names":{"realm":"Eitebore","ruler":"King Wauwei VII"},"tests":[47,100,100,100,100]},
  {"theme":"yoke","v":7,"seed":1234,"polity":4,"from":780,"span":80,"goal":{"kind":"free","need":10},"facts":{"towns":7,"people":1348,"age":24,"foe":1,"since":760,"times":5.2},"names":{"realm":"Shogelun","ruler":"King Gensheku","foe":"Refus"},"tests":[0,100,100,100,100]},
  {"theme":"last","v":7,"seed":63,"polity":8,"from":910,"span":100,"goal":{"kind":"regrow","need":6},"facts":{"towns":2,"people":592,"age":56,"peak":24,"peakYear":730},"names":{"realm":"East Bowedan","ruler":"King Skichel VI"},"tests":[50,100,50,50,33]},
  {"theme":"strings","v":7,"seed":24,"polity":38,"from":600,"span":60,"goal":{"kind":"strings","need":4},"facts":{"towns":35,"people":10870,"foe":0},"names":{"realm":"Webalak","ruler":""},"tests":[100,100,75,0,0]},
] },
]
