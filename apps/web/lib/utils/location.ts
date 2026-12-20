import type { Location } from "@/types/analytics";
import cities from "../geo/cities.json";

type Place = { country?: string | null; city?: string | null; region?: string | null };

export function decodeCity(city?: string | null) {
  if (!city) return undefined;
  try {
    return decodeURIComponent(city).trim();
  } catch {
    return city.trim();
  }
}

export function processLocationData(scans: Place[]): Location[] {
  const places = new Map<string, Location>();
  const byCountry = new Map<string, Map<string, Location[]>>();
  for (const scan of scans) {
    const country = scan.country?.toUpperCase();
    const city = scan.city || undefined;
    const region = scan.region || undefined;
    if (!country && !city) continue;
    const key = JSON.stringify([country, region, city]);
    const existing = places.get(key);
    if (existing) {
      existing.count++;
      continue;
    }
    const place: Location = { country, region, city, count: 1 };
    places.set(key, place);
    if (!country || !city || !Object.hasOwn(cities, country)) continue;
    const names = byCountry.get(country) ?? new Map<string, Location[]>();
    byCountry.set(country, names);
    const name = city.toLowerCase();
    names.set(name, [...(names.get(name) ?? []), place]);
  }

  // GeoNames US admin codes are postal abbreviations. Other countries
  // may use different coding systems, so leave ambiguous matches unplotted.
  for (const [country, names] of byCountry) {
    const matched = new Set<Location>();
    for (const row of cities[country as keyof typeof cities].split("\n")) {
      const [city, alias, region, lat, lng] = row.split("|");
      for (const name of new Set([city.toLowerCase(), alias.toLowerCase()])) {
        for (const place of names.get(name) ?? []) {
          if (country === "US" && place.region && place.region !== region) continue;
          if (matched.has(place)) {
            delete place.lat;
            delete place.lng;
          } else {
            place.lat = Number(lat);
            place.lng = Number(lng);
            matched.add(place);
          }
        }
      }
    }
  }
  return [...places.values()];
}
