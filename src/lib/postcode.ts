/**
 * Frontdesk AI — Postcode Distance Utility
 *
 * Checks whether a postcode is within 5 miles of WV2 2HH (Wolverhampton).
 * Uses the free postcodes.io API — no API key needed.
 */

const WV2_2HH = "WV2 2HH";
const FIVE_MILES_METRES = 8046.72;

interface PostcodeResult {
  postcode: string;
  latitude: number;
  longitude: number;
}

/**
 * Haversine distance between two lat/lon points in metres.
 */
function haversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6_371_000; // Earth radius in metres
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Normalise a UK postcode for the API (uppercase, trim, add space if missing).
 */
function normalise(postcode: string): string {
  const clean = postcode.trim().toUpperCase().replace(/\s+/g, " ");
  // Add a space if missing (e.g. "WV22HH" → "WV2 2HH")
  if (!clean.includes(" ")) {
    const match = clean.match(/^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/);
    if (match) {
      return `${match[1]} ${match[2]}`;
    }
  }
  return clean;
}

/**
 * Fetch coordinates for a list of postcodes using the bulk endpoint.
 * Returns a Map of normalised postcode → { latitude, longitude }.
 */
async function bulkLookup(
  postcodes: string[],
): Promise<Map<string, PostcodeResult>> {
  const result = new Map<string, PostcodeResult>();

  try {
    const res = await fetch("https://api.postcodes.io/postcodes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postcodes }),
    });

    if (!res.ok) return result;

    const body = (await res.json()) as {
      result: Array<{
        query: string;
        result: { postcode: string; latitude: number; longitude: number } | null;
      }>;
    };

    for (const item of body.result ?? []) {
      if (item.result) {
        const key = normalise(item.result.postcode);
        result.set(key, {
          postcode: item.result.postcode,
          latitude: item.result.latitude,
          longitude: item.result.longitude,
        });
      }
    }
  } catch {
    // API error — return empty map
  }

  return result;
}

/**
 * Check whether a given postcode is within 5 miles of WV2 2HH.
 *
 * @param postcode - A UK postcode string (e.g. "WV1 1AA")
 * @returns true if within 5 miles, false if outside range or invalid postcode
 */
export async function isWithin5MilesOfWV22HH(
  postcode: string,
): Promise<boolean> {
  if (!postcode || !postcode.trim()) return false;

  const normalised = normalise(postcode);

  try {
    const coords = await bulkLookup([WV2_2HH, normalised]);

    const wv2 = coords.get(normalise(WV2_2HH));
    const target = coords.get(normalised);

    if (!wv2 || !target) return false;

    const distance = haversineDistance(
      wv2.latitude,
      wv2.longitude,
      target.latitude,
      target.longitude,
    );

    return distance <= FIVE_MILES_METRES;
  } catch {
    return false;
  }
}
