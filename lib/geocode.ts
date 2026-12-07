export type GeoLabel = {
  suburb: string | null;
  municipality: string | null;
  province: string | null;
};

export type GeocodeFeature = {
  id?: string;
  text: string;
  place_name?: string;
  place_type?: string[];
  context?: Array<{ id: string; text: string }>;
};

// Feature types that name an area people would recognise as "where I live".
const AREA_TYPES = new Set(["neighbourhood", "neighborhood", "place"]);

function contextLevel(id: string | undefined): string {
  return (id || "").split(".")[0];
}

function pick(
  context: NonNullable<GeocodeFeature["context"]>,
  ...levels: string[]
): string | null {
  for (const level of levels) {
    const hit = context.find((c) => contextLevel(c.id) === level);
    if (hit?.text) return hit.text;
  }
  return null;
}

/**
 * Shortens official council names for display and storage while keeping them
 * matchable: "Witzenberg Local Municipality" → "Witzenberg",
 * "City of Johannesburg Metropolitan Municipality" → "City of Johannesburg",
 * "Cape Winelands District Municipality" → "Cape Winelands District".
 */
export function tidyCouncilName(name: string): string {
  return name
    .trim()
    .replace(/\s+(local|metropolitan)\s+municipality$/i, "")
    .replace(/\s+district\s+municipality$/i, " District")
    .replace(/\s+municipality$/i, "");
}

/**
 * Turns a MapTiler reverse-geocoding result into a label. MapTiler's South
 * African hierarchy, smallest to largest:
 *   neighbourhood / place = suburb or town
 *   locality              = ward (e.g. "Witzenberg Ward 4")
 *   municipality          = local municipality
 *   county                = district municipality, or the metro itself in the
 *                           eight metros, which have no "municipality" level
 *   region                = province
 */
export function labelFromFeature(feature: GeocodeFeature): GeoLabel {
  const context = feature.context || [];

  const council = pick(context, "municipality", "county");
  const province = pick(context, "region");

  const topIsArea = (feature.place_type || []).some((t) => AREA_TYPES.has(t));
  const suburb =
    (topIsArea ? feature.text : null) ??
    pick(context, "neighbourhood", "neighborhood", "place", "locality");

  return {
    suburb: suburb || null,
    municipality: council ? tidyCouncilName(council) : null,
    province,
  };
}

export async function reverseGeocode(lat: number, lng: number): Promise<GeoLabel> {
  const empty: GeoLabel = { suburb: null, municipality: null, province: null };
  const key = process.env.NEXT_PUBLIC_MAPTILER_KEY;
  if (!key) return empty;

  try {
    const url = `https://api.maptiler.com/geocoding/${lng},${lat}.json?key=${encodeURIComponent(
      key
    )}&limit=1&language=en`;
    const res = await fetch(url);
    if (!res.ok) return empty;
    const data = (await res.json()) as { features?: GeocodeFeature[] };
    const feature = data.features?.[0];
    return feature ? labelFromFeature(feature) : empty;
  } catch {
    return empty;
  }
}

export function formatLocation(label: GeoLabel | null): string | null {
  if (!label) return null;
  if (label.suburb && label.municipality) return `${label.suburb}, ${label.municipality}`;
  return label.suburb || label.municipality || null;
}
