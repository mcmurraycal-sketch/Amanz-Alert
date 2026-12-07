import type { SupabaseClient } from "@supabase/supabase-js";

export type AuthorityKind =
  | "municipality"
  | "district"
  | "province_dws"
  | "national"
  | "oversight";

export type Authority = {
  id: string;
  kind: AuthorityKind;
  name: string;
  match_aliases: string[];
  province: string | null;
  email_primary: string;
  email_cc: string[];
  verified_at: string | null;
};

/**
 * How the primary ("To") recipient was chosen when the outage's municipality
 * couldn't be matched: the provincial DWS office, or national DWS as a last resort.
 */
export type RoutingFallback = "province" | "national" | null;

export type ComplaintRouting = {
  to: string[];
  cc: string[];
  labels: string[];
  hasMunicipalMatch: boolean;
  fallback: RoutingFallback;
};

export type RoutingPlace = {
  municipality: string | null | undefined;
  province: string | null | undefined;
  /** Town or suburb. Used to reach districts that supply water by town. */
  suburb?: string | null;
};

// Words that describe the *type* of council rather than which one it is.
const GENERIC_WORDS = new Set([
  "local",
  "metropolitan",
  "metro",
  "district",
  "municipality",
  "municipal",
  "city",
  "of",
  "the",
]);

// Partial matches are whole-word only and need at least this many letters, so a
// short alias like "PE" or "CoT" can never match inside "Petervale" or "Scottsville".
const MIN_PARTIAL_LENGTH = 4;

function normalise(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** "City of Johannesburg Metropolitan Municipality" → "johannesburg" */
export function coreName(s: string): string {
  return normalise(s)
    .split(" ")
    .filter((w) => w && !GENERIC_WORDS.has(w))
    .join(" ");
}

function containsPhrase(haystack: string, needle: string): boolean {
  return ` ${haystack} `.includes(` ${needle} `);
}

function sameProvince(a: string | null | undefined, b: string | null | undefined): boolean {
  return !!a && !!b && normalise(a) === normalise(b);
}

/** 2 = exact match on name or alias, 1 = whole-word partial match, 0 = none. */
function matchStrength(a: Authority, place: string): number {
  const target = coreName(place);
  if (!target) return 0;
  let best = 0;
  for (const candidate of [a.name, ...(a.match_aliases ?? [])]) {
    const c = coreName(candidate);
    if (!c) continue;
    if (c === target) return 2;
    if (
      c.length >= MIN_PARTIAL_LENGTH &&
      target.length >= MIN_PARTIAL_LENGTH &&
      (containsPhrase(target, c) || containsPhrase(c, target))
    ) {
      best = 1;
    }
  }
  return best;
}

/** Councils of the given kinds matching `name`, keeping only the strongest matches. */
function bestMatches(
  authorities: Authority[],
  name: string | null | undefined,
  province: string | null | undefined,
  kind: AuthorityKind,
  exactOnly = false
): Authority[] {
  if (!name) return [];
  let top = 0;
  let found: Authority[] = [];
  for (const a of authorities) {
    if (a.kind !== kind) continue;
    if (province && a.province && !sameProvince(a.province, province)) continue;
    const strength = matchStrength(a, name);
    if (strength === 0 || (exactOnly && strength < 2)) continue;
    if (strength > top) {
      top = strength;
      found = [a];
    } else if (strength === top) {
      found.push(a);
    }
  }
  return found;
}

/** One clear winner, or nothing: two equally good candidates means we'd be guessing. */
function onlyOne(found: Authority[]): Authority[] {
  return found.length === 1 ? found : [];
}

/**
 * The councils that should receive a complaint about this place. Never crosses a
 * province boundary when the province is known, and returns nothing rather than
 * guessing when two councils of the same kind match equally well.
 *
 * Can return both a local municipality and its district. In much of the country
 * the district, not the local council, supplies the water, and the directory
 * lists those towns against the district. Addressing both means the one that
 * actually supplies water always gets the complaint.
 */
export function findResponsibleCouncils(
  authorities: Authority[],
  place: RoutingPlace
): Authority[] {
  const { municipality, suburb, province } = place;

  let local = onlyOne(bestMatches(authorities, municipality, province, "municipality"));
  if (local.length === 0) {
    local = onlyOne(bestMatches(authorities, suburb, province, "municipality", true));
  }

  const district = onlyOne([
    ...new Set([
      ...bestMatches(authorities, municipality, province, "district"),
      ...bestMatches(authorities, suburb, province, "district", true),
    ]),
  ]);

  return [...local, ...district];
}

export function routeComplaint(
  authorities: Authority[],
  place: RoutingPlace
): ComplaintRouting {
  const to: string[] = [];
  const cc: string[] = [];
  const labels: string[] = [];
  let fallback: RoutingFallback = null;

  const councils = findResponsibleCouncils(authorities, place);
  const province = councils[0]?.province ?? place.province ?? null;
  const provincialDws = province
    ? authorities.find((a) => a.kind === "province_dws" && sameProvince(a.province, province))
    : undefined;

  if (councils.length > 0) {
    // The responsible council(s) are the primary recipients; provincial DWS is copied in.
    for (const c of councils) {
      to.push(c.email_primary);
      cc.push(...c.email_cc);
      labels.push(c.name);
    }
    if (provincialDws) {
      cc.push(provincialDws.email_primary, ...provincialDws.email_cc);
      labels.push(provincialDws.name);
    }
  } else if (provincialDws) {
    // Municipality unknown or not in the directory yet: the provincial water
    // department becomes the primary recipient so the complaint still lands
    // with someone who has oversight in the right province.
    to.push(provincialDws.email_primary);
    cc.push(...provincialDws.email_cc);
    labels.push(provincialDws.name);
    fallback = "province";
  } else {
    fallback = "national";
  }

  // National DWS and the Public Protector are always copied in.
  for (const a of authorities) {
    if (a.kind === "national" || a.kind === "oversight") {
      cc.push(a.email_primary, ...a.email_cc);
      labels.push(a.name);
    }
  }

  // With no municipal or provincial match at all, national DWS becomes "To".
  if (to.length === 0) {
    const national = authorities.find((a) => a.kind === "national");
    if (national) to.push(national.email_primary);
  }

  const uniqueTo = Array.from(new Set(to.filter(Boolean)));
  return {
    to: uniqueTo,
    cc: Array.from(new Set(cc.filter((e) => e && !uniqueTo.includes(e)))),
    labels: Array.from(new Set(labels)),
    hasMunicipalMatch: councils.length > 0,
    fallback,
  };
}

export async function loadAuthorities(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any, any, any>
): Promise<Authority[]> {
  const { data } = await supabase
    .from("authorities")
    .select(
      "id, kind, name, match_aliases, province, email_primary, email_cc, verified_at"
    );
  return (data || []) as Authority[];
}
