import { test } from "node:test";
import assert from "node:assert/strict";
import { labelFromFeature, tidyCouncilName, type GeocodeFeature } from "./geocode.ts";

// Real MapTiler reverse-geocoding responses for public landmarks (captured 2026-12-07).
const ctx = (pairs: Array<[string, string]>) =>
  pairs.map(([level, text], i) => ({ id: `${level}.${i}`, text }));

const petervale: GeocodeFeature = {
  text: "Clifton Road",
  place_type: ["address"],
  context: ctx([
    ["postal_code", "2151"],
    ["place", "Paulshof"],
    ["locality", "Johannesburg Ward 93"],
    ["county", "City of Johannesburg Metropolitan Municipality"],
    ["region", "Gauteng"],
    ["country", "South Africa"],
  ]),
};

const princeAlfredHamlet: GeocodeFeature = {
  text: "Protea Avenue",
  place_type: ["address"],
  context: ctx([
    ["place", "Prince Alfred Hamlet"],
    ["locality", "Witzenberg Ward 4"],
    ["municipality", "Witzenberg Local Municipality"],
    ["county", "Cape Winelands District Municipality"],
    ["region", "Western Cape"],
    ["country", "South Africa"],
  ]),
};

const camperdown: GeocodeFeature = {
  text: "SADC 36 (northbound)",
  place_type: ["road"],
  context: ctx([
    ["postal_code", "3750"],
    ["place", "Camperdown"],
    ["locality", "Mkhambathini Ward 4"],
    ["municipality", "Mkhambathini Local Municipality"],
    ["county", "uMgungundlovu District Municipality"],
    ["region", "KwaZulu-Natal"],
  ]),
};

const gqeberha: GeocodeFeature = {
  text: "Salisbury Avenue",
  place_type: ["address"],
  context: ctx([
    ["postal_code", "6001"],
    ["place", "Mount Croix"],
    ["major_landform", "Baakens River"],
    ["county", "Nelson Mandela Bay Metropolitan Municipality"],
    ["region", "Eastern Cape"],
  ]),
};

test("tidyCouncilName shortens official council names", () => {
  assert.equal(tidyCouncilName("Witzenberg Local Municipality"), "Witzenberg");
  assert.equal(tidyCouncilName("City of Johannesburg Metropolitan Municipality"), "City of Johannesburg");
  assert.equal(tidyCouncilName("Cape Winelands District Municipality"), "Cape Winelands District");
  assert.equal(tidyCouncilName("City of Cape Town"), "City of Cape Town");
});

test("metros: the council comes from 'county', the suburb from 'place'", () => {
  assert.deepEqual(labelFromFeature(petervale), {
    suburb: "Paulshof",
    municipality: "City of Johannesburg",
    province: "Gauteng",
  });
  assert.equal(labelFromFeature(gqeberha).municipality, "Nelson Mandela Bay");
});

test("local municipalities beat their district", () => {
  assert.deepEqual(labelFromFeature(princeAlfredHamlet), {
    suburb: "Prince Alfred Hamlet",
    municipality: "Witzenberg",
    province: "Western Cape",
  });
  assert.equal(labelFromFeature(camperdown).municipality, "Mkhambathini");
});

test("a road or street address is never used as the suburb, and neither is the ward", () => {
  for (const f of [petervale, princeAlfredHamlet, camperdown, gqeberha]) {
    const { suburb } = labelFromFeature(f);
    assert.notEqual(suburb, f.text);
    assert.ok(!/ward \d+/i.test(suburb ?? ""), `ward leaked into suburb: ${suburb}`);
  }
});

test("a named area at the top of the result is used directly", () => {
  const f: GeocodeFeature = {
    text: "Joza",
    place_type: ["neighbourhood"],
    context: ctx([["municipality", "Makana Local Municipality"], ["region", "Eastern Cape"]]),
  };
  assert.deepEqual(labelFromFeature(f), { suburb: "Joza", municipality: "Makana", province: "Eastern Cape" });
});

test("missing levels come back as null, and the province is never used as the council", () => {
  assert.deepEqual(labelFromFeature({ text: "N2", place_type: ["road"], context: ctx([["region", "Eastern Cape"]]) }), {
    suburb: null,
    municipality: null,
    province: "Eastern Cape",
  });
});
