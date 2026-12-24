// lane v8a (link version 8): a realm held from behind the throne asks other things as its state changes; and the door's stories are worded by the world.
import { describe, expect, it } from 'vitest'
import { DecisionKind, HoldMatter, OrderKind, decodeOrders, decodeSeat, type History, type Order } from '../../../contract.ts'
import { decisionCardModel } from '../../../ui/seat/cardModel.ts'
import { doorWords } from '../../../ui/seat/network/door.ts'
import { createHistoryRun, generateWorld, simulateHistory } from '../../index.ts'
import { hashAll } from '../seat/hashing.ts'

/** A session of 105 years that won Moledros in 1027 and held it (runs/v8a, the player of runs/z3/open.ts). */
const SESSION = '1002:choice:1:0;1002:nethost:0:7;1003:choice:1:11;1003:netdoor:0:3;1004:choice:1:17;1004:netear:0:80;1006:choice:1:26;1006:netdoor:0:10;1009:choice:1:34;1009:netdoor:0:18;1010:choice:1:40;1010:nethouse:0:161;1011:choice:1:48;1011:netdoor:0:4;1012:choice:1:57;1012:nettie:0:18;1012:nettie:0:74;1013:choice:1:67;1014:choice:1:73;1014:netdoor:0:25;1016:choice:1:80;1016:netbribe:0:10;1019:choice:1:90;1019:nettie:0:5;1020:choice:1:96;1020:netmove:0:80;1021:choice:1:106;1021:netdoor:0:34;1022:choice:1:112;1022:netwant:0:56;1023:choice:1:120;1023:netbribe:0:10;1026:choice:1:128;1026:netmove:0:80;1027:choice:1:136;1027:nettie:0:90;1027:nettie:0:98;1028:choice:1:146;1028:levy:10;1028:nethand:0:83;1029:choice:1:153;1029:netbribe:0:10;1030:choice:1:161;1031:choice:1:168;1031:netplace:0:80;1032:choice:1:176;1032:netmove:0:80;1033:choice:1:184;1033:netwant:0:19;1034:choice:1:195;1035:choice:1:201;1035:netlow:0:10;1036:choice:1:212;1036:nethouse:0:208;1037:choice:1:216;1037:netwant:0:91;1038:choice:1:225;1038:netdoor:0:41;1039:choice:1:235;1039:levy:10;1039:nethand:0:83;1042:choice:1:241;1042:nethouse:0:160;1043:choice:1:249;1043:netdoor:0:49;1044:choice:1:256;1044:nettie:0:123;1044:nettie:0:187;1045:choice:1:264;1045:netmove:0:80;1046:choice:1:272;1046:netbribe:0:10;1047:choice:1:283;1048:choice:1:293;1049:choice:1:296;1049:netwant:0:99;1050:choice:1:304;1050:netlow:0:10;1051:choice:1:312;1051:netmove:0:80;1052:choice:1:321;1053:choice:1:331;1054:choice:1:337;1055:choice:1:344;1055:nethouse:0:160;1056:choice:1:354;1056:netdoor:0:59;1057:choice:1:361;1057:netdoor:0:65;1059:choice:1:368;1059:nettie:0:259;1059:nettie:0:211;1060:choice:1:380;1061:choice:1:386;1062:choice:1:393;1062:netear:0:80;1063:choice:1:402;1063:netdoor:0:74;1064:choice:1:409;1064:netdoor:0:61;1065:choice:1:416;1065:netwant:0:256;1067:choice:1:424;1067:netplace:0:83;1068:choice:1:433;1068:nethouse:0:162;1069:choice:1:440;1069:netwant:0:112;1070:choice:1:448;1070:netmove:0:80;1071:choice:1:456;1071:netwant:0:99;1072:choice:1:464;1072:netwant:0:283;1073:choice:1:473;1073:netlow:0:10;1074:choice:1:481;1075:choice:1:488;1075:netplace:0:81;1076:choice:1:497;1077:choice:1:504;1077:netturn:0:81;1078:choice:1:515;1078:levy:10;1078:nethand:0:83;1079:choice:1:522;1080:choice:1:530;1080:netdoor:0:99;1082:choice:1:536;1082:netbribe:0:10;1083:choice:1:544;1083:netafter:0:82;1084:choice:1:552;1084:netplace:0:83;1085:choice:1:560;1085:netdoor:0:104;1086:choice:1:568;1086:netbribe:0:10;1087:choice:1:579;1088:choice:1:584;1088:netwant:0:259;1089:choice:1:592;1089:netbribe:0:10;1090:choice:1:602;1090:netturn:0:81;1091:choice:1:608;1091:nettie:0:414;1092:choice:1:617;1092:netdoor:0:101;1093:choice:1:624;1093:netplace:0:82;1094:choice:1:632;1094:netwant:0:283;1095:choice:1:640;1095:netmove:0:80;1096:choice:1:650;1096:levy:10;1096:nethand:0:83;1097:choice:1:656;1097:netbribe:0:10;1098:choice:1:665;1098:netdoor:0:121;1101:choice:1:672;1101:netwant:0:408;1102:choice:1:683;1103:choice:1:688;1103:netmove:0:80;1104:choice:1:696;1104:netwant:0:259;1105:choice:1:705;1105:nettie:0:486'
const orders: Order[] = decodeOrders(SESSION)
const play = (years: number, v: number): History => simulateHistory(generateWorld(2024, { subdivisions: 48 }), { preset: 'realistic', presetVersion: v, years: 1000 + years, seat: decodeSeat('network:20:1000')!, orders: orders.filter((x) => x.year <= 1000 + years) })

describe('link version 8: behind the throne', () => {
  const h = play(105, 8), S = h.seat!, D = S.decisions, N = S.network!
  const nudges = Array.from({ length: D.count }, (_, d) => d).filter((d) => D.kind[d] === DecisionKind.NetNudge)
  it('the card is about what goes on in the realm, never the same matter twice running with the same answers', () => {
    expect(N.held.length).toBeGreaterThan(0)
    expect(nudges.length).toBeGreaterThan(4)
    expect(new Set(nudges.map((d) => D.info![d] & 7)).size).toBeGreaterThan(2)
    const said = nudges.map((d) => { const m = decisionCardModel(h, d, 1, 1); expect(`${m.title} ${m.situation} ${m.options.map((o) => o.label + o.note).join(' ')}`).not.toMatch(/undefined|NaN/); return `${m.title}|${m.situation.split(' says: ')[0]}|${m.options.map((o) => o.key).join()}` })
    for (let i = 1; i < said.length; i++) expect(said[i]).not.toBe(said[i - 1])
    for (const d of nudges) {
      const c = N.cards[d], m = D.info![d] & 7
      expect(D.optStart[d + 1] - D.optStart[d]).toBeGreaterThanOrEqual(2)
      if (m === HoldMatter.Eyes) expect(c.exposure > 0 || c.stage > 0).toBe(true)
      if (m === HoldMatter.Cold) expect(N.people[D.info![d] >> 3].polity).toBe(c.polity)
      if (m === HoldMatter.War) expect([...D.orderKind.slice(D.orderStart[D.optStart[d]], D.orderStart[D.optStart[d + 1]])]).toContain(OrderKind.Peace)
    }
  })
  it('played live, card by card, it is the same', () => {
    const run = createHistoryRun(generateWorld(2024, { subdivisions: 48 }), { preset: 'realistic', presetVersion: 8, seat: decodeSeat('network:20:1000')! })
    run.advanceTo(1000)
    while (run.year < 1105) { run.playSeat!(1105); run.addOrders!(orders.filter((x) => x.year === run.year + 1)) }
    expect(hashAll(run.advanceTo(1105))).toBe(hashAll({ ...h, orders: run.advanceTo(1105).orders, orderOutcomes: run.advanceTo(1105).orderOutcomes }))
  })
  it('version 7 has none of it; a story is worded otherwise in another world and in another kind of house', () => {
    const old = play(60, 7), o = old.seat!
    expect(o.network!.telling).toBeUndefined()
    for (let d = 0; d < o.decisions.count; d++) if (o.decisions.kind[d] === DecisionKind.NetNudge) expect(o.decisions.info![d]).toBe(0)
    const told = (x: object): string[] => { const g = { ...h, seat: { ...S, network: { ...N, ...x } } } as History; return N.tales!.map((t) => doorWords(g, t, false, t.year, -1)) }
    const a = told({}), others = [told({ telling: 7 }), told({ telling: 42 }), told({ telling: 61343 }), told({ origin: 1 })]
    let same = 0
    for (const b of others) b.forEach((t, i) => { if (t === a[i]) same++ })
    expect(same / (others.length * a.length)).toBeLessThan(0.2)
    expect(told({})).toEqual(a)
  })
})
