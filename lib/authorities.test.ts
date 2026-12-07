import { test } from "node:test";
import assert from "node:assert/strict";
import {
  coreName,
  findResponsibleCouncils,
  routeComplaint,
  type Authority,
  type AuthorityKind,
  type RoutingPlace,
} from "./authorities.ts";

let nextId = 0;
function authority(
  kind: AuthorityKind,
  name: string,
  province: string | null,
  aliases: string[] = []
): Authority {
  const slug = coreName(name).replace(/ /g, "-") || "x";
  return {
    id: String(++nextId),
    kind,
    name,
    match_aliases: aliases,
    province,
    email_primary: `${slug}@example.org`,
    email_cc: [],
    verified_at: null,
  };
}

// A small slice of the real directory, including the short aliases that caused
// the original misroutes ("PE" matching inside "Petervale").
const nmb = authority("municipality", "Nelson Mandela Bay Municipality", "Eastern Cape", ["NMB", "PE", "Port Elizabeth", "Gqeberha"]);
const coj = authority("municipality", "City of Johannesburg", "Gauteng", ["CoJ", "Jhb", "Johannesburg", "Joburg"]);
const tshwane = authority("municipality", "City of Tshwane", "Gauteng", ["CoT", "Pretoria"]);
const msunduzi = authority("municipality", "Msunduzi Local Municipality", "KwaZulu-Natal", ["PMB", "Pietermaritzburg"]);
const map = authority("municipality", "Maluti-a-Phofung Local Municipality", "Free State", ["MAP", "Harrismith"]);
const witzenberg = authority("municipality", "Witzenberg Local Municipality", "Western Cape", ["Ceres", "Tulbagh", "Prince Alfred Hamlet"]);
const makana = authority("municipality", "Makana Local Municipality", "Eastern Cape", ["Makhanda", "Grahamstown"]);
const cct = authority("municipality", "City of Cape Town", "Western Cape", ["CCT", "Cape Town"]);
const ksd = authority("municipality", "King Sabata Dalindyebo Local Municipality", "Eastern Cape", ["KSD", "Mthatha"]);
const orTambo = authority("district", "OR Tambo District Municipality", "Eastern Cape", ["Mthatha", "Umtata"]);
const winelands = authority("district", "Cape Winelands District Municipality", "Western Cape");
const umgungundlovu = authority("district", "uMgungundlovu District Municipality", "KwaZulu-Natal");
const dwsGauteng = authority("province_dws", "DWS Gauteng", "Gauteng");
const dwsKzn = authority("province_dws", "DWS KwaZulu-Natal", "KwaZulu-Natal");
const dwsWc = authority("province_dws", "DWS Western Cape", "Western Cape");
const dwsEc = authority("province_dws", "DWS Eastern Cape", "Eastern Cape");
const dwsNational = authority("national", "Department of Water and Sanitation", null);
const protector = authority("oversight", "Public Protector", null);

const ALL = [nmb, coj, tshwane, msunduzi, map, witzenberg, makana, cct, ksd, orTambo, winelands, umgungundlovu, dwsGauteng, dwsKzn, dwsWc, dwsEc, dwsNational, protector];

const councils = (municipality: string | null, province: string | null, suburb?: string) =>
  findResponsibleCouncils(ALL, { municipality, province, suburb } satisfies RoutingPlace);

test("coreName strips council-type words, case and accents", () => {
  assert.equal(coreName("City of Johannesburg Metropolitan Municipality"), "johannesburg");
  assert.equal(coreName("Dr Beyers Naudé Local Municipality"), "dr beyers naude");
  assert.equal(coreName("Kai !Garib"), "kai garib");
});

test("regression: Petervale never routes to Nelson Mandela Bay via the alias 'PE'", () => {
  assert.deepEqual(councils("Petervale", "Gauteng"), []);
  assert.deepEqual(councils("Petervale", null), []);
});

test("short aliases can't match inside other place names", () => {
  assert.deepEqual(councils("Scottsville", "KwaZulu-Natal"), []); // "CoT" (Tshwane)
  assert.deepEqual(councils("Mapleton", "Gauteng"), []); // "MAP" (Maluti-a-Phofung)
});

test("short aliases still work as exact matches", () => {
  assert.deepEqual(councils("PE", "Eastern Cape"), [nmb]);
  assert.deepEqual(councils("PMB", "KwaZulu-Natal"), [msunduzi]);
});

test("MapTiler-style council names route to the right authority", () => {
  assert.deepEqual(councils("City of Johannesburg", "Gauteng"), [coj]);
  assert.deepEqual(councils("City of Johannesburg Metropolitan Municipality", "Gauteng"), [coj]);
  assert.deepEqual(councils("Nelson Mandela Bay", "Eastern Cape"), [nmb]);
  assert.deepEqual(councils("Witzenberg", "Western Cape"), [witzenberg]);
  assert.deepEqual(councils("Makana", "Eastern Cape"), [makana]);
  assert.deepEqual(councils("City of Cape Town", "Western Cape"), [cct]);
  assert.deepEqual(councils("uMgungundlovu District", "KwaZulu-Natal"), [umgungundlovu]);
});

test("old stored town names still route through aliases", () => {
  assert.deepEqual(councils("Prince Alfred Hamlet", "Western Cape"), [witzenberg]);
  assert.deepEqual(councils("Makhanda", "Eastern Cape"), [makana]);
});

test("never crosses a province boundary", () => {
  assert.deepEqual(councils("Johannesburg", "Western Cape"), []);
  assert.deepEqual(councils("Cape Town", "Gauteng"), []);
});

test("a town listed under both a local council and its district reaches both", () => {
  // Old reports stored the town as the municipality.
  assert.deepEqual(councils("Mthatha", "Eastern Cape"), [ksd, orTambo]);
  // New reports store the council, plus the town as the suburb.
  assert.deepEqual(councils("King Sabata Dalindyebo", "Eastern Cape", "Mthatha"), [ksd, orTambo]);
});

test("the suburb only picks up a district on an exact match", () => {
  assert.deepEqual(councils("King Sabata Dalindyebo", "Eastern Cape", "Mthatha Central"), [ksd]);
});

test("the suburb can identify the council when the municipality is missing", () => {
  assert.deepEqual(councils(null, "Eastern Cape", "Grahamstown"), [makana]);
});

test("two equally good matches of the same kind return nothing instead of guessing", () => {
  const a = authority("municipality", "Letaba", "Limpopo");
  const b = authority("municipality", "Tzaneen", "Limpopo");
  const place = { municipality: "Letaba Tzaneen", province: "Limpopo" };
  assert.deepEqual(findResponsibleCouncils([a], place), [a]);
  assert.deepEqual(findResponsibleCouncils([b], place), [b]);
  assert.deepEqual(findResponsibleCouncils([a, b], place), []);
});

test("matched council is 'To'; provincial DWS, national DWS and Public Protector are CC'd", () => {
  const r = routeComplaint(ALL, { municipality: "Witzenberg", province: "Western Cape" });
  assert.deepEqual(r.to, [witzenberg.email_primary]);
  assert.ok(r.cc.includes(dwsWc.email_primary));
  assert.ok(r.cc.includes(dwsNational.email_primary));
  assert.ok(r.cc.includes(protector.email_primary));
  assert.equal(r.labels[0], witzenberg.name);
  assert.equal(r.hasMunicipalMatch, true);
  assert.equal(r.fallback, null);
});

test("local council and water-supplying district are both 'To'", () => {
  const r = routeComplaint(ALL, { municipality: "King Sabata Dalindyebo", province: "Eastern Cape", suburb: "Mthatha" });
  assert.deepEqual(r.to, [ksd.email_primary, orTambo.email_primary]);
  assert.ok(r.cc.includes(dwsEc.email_primary));
});

test("unknown municipality falls back to the provincial DWS as 'To'", () => {
  const r = routeComplaint(ALL, { municipality: "Mkhambathini", province: "KwaZulu-Natal" });
  assert.deepEqual(r.to, [dwsKzn.email_primary]);
  assert.equal(r.hasMunicipalMatch, false);
  assert.equal(r.fallback, "province");
});

test("Petervale in Gauteng goes to DWS Gauteng, not Nelson Mandela Bay", () => {
  const r = routeComplaint(ALL, { municipality: "Petervale", province: "Gauteng" });
  assert.deepEqual(r.to, [dwsGauteng.email_primary]);
  assert.ok(![...r.to, ...r.cc].includes(nmb.email_primary));
});

test("with no location at all, national DWS becomes 'To'", () => {
  const r = routeComplaint(ALL, { municipality: null, province: null });
  assert.deepEqual(r.to, [dwsNational.email_primary]);
  assert.equal(r.fallback, "national");
  assert.ok(!r.cc.includes(dwsNational.email_primary));
});
