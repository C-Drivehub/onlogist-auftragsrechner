// Public transport connections via Transitous (MOTIS 2 API), with a rough fallback estimate.
import {
  TRANSITOUS_PLAN_URL, TRANSITOUS_MAX_ACCESS_SECONDS, TRANSIT_FALLBACK_SPEED_KMH, TRANSIT_FALLBACK_DETOUR_FACTOR,
  TRANSIT_FALLBACK_OVERHEAD_MIN, BAHN_SEARCH_URL,
} from "./config.js";

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
const EARTH_RADIUS_KM = 6371;
const DEG_TO_RAD = Math.PI / 180;
const WALK_MODE = "WALK";
const cache = new Map();   // per session: "lat,lon|lat,lon|time" -> connection

function distanceKm(a, b) {
  const dLat = (b.lat - a.lat) * DEG_TO_RAD, dLon = (b.lon - a.lon) * DEG_TO_RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * DEG_TO_RAD) * Math.cos(b.lat * DEG_TO_RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

// Rough door-to-door estimate when Transitous cannot be reached.
export function estimateConnection(from, to, departure) {
  const minutes = distanceKm(from, to) * TRANSIT_FALLBACK_DETOUR_FACTOR / TRANSIT_FALLBACK_SPEED_KMH * MINUTES_PER_HOUR + TRANSIT_FALLBACK_OVERHEAD_MIN;
  return { start: departure, end: new Date(departure.getTime() + minutes * MS_PER_MINUTE), transfers: null, legs: [], estimated: true };
}

function summarizeLegs(legs) {
  return legs.filter(leg => leg.mode !== WALK_MODE).map(leg => ({
    name: leg.displayName || leg.routeShortName || leg.tripShortName || leg.mode,
    from: leg.from?.name, to: leg.to?.name,
    start: new Date(leg.startTime), end: new Date(leg.endTime),
  }));
}

// Earliest-arriving connection departing at or after `departure`. Falls back to an estimate on any failure.
export async function findConnection(from, to, departure) {
  const key = `${from.lat},${from.lon}|${to.lat},${to.lon}|${departure.toISOString()}`;
  if (cache.has(key)) return cache.get(key);
  const params = new URLSearchParams({
    fromPlace: `${from.lat},${from.lon}`, toPlace: `${to.lat},${to.lon}`, time: departure.toISOString(),
    maxPreTransitTime: TRANSITOUS_MAX_ACCESS_SECONDS, maxPostTransitTime: TRANSITOUS_MAX_ACCESS_SECONDS, language: "de",
  });
  let connection;
  try {
    const response = await fetch(`${TRANSITOUS_PLAN_URL}?${params}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = await response.json();
    const candidates = [...(body.itineraries || []), ...(body.direct || [])]
      .filter(itinerary => new Date(itinerary.startTime) >= departure)
      .sort((a, b) => new Date(a.endTime) - new Date(b.endTime));
    const best = candidates[0];
    connection = best
      ? { start: new Date(best.startTime), end: new Date(best.endTime), transfers: best.transfers ?? 0, legs: summarizeLegs(best.legs || []), estimated: false }
      : estimateConnection(from, to, departure);
  } catch (error) {
    connection = estimateConnection(from, to, departure);
  }
  cache.set(key, connection);
  return connection;
}

// Link to the same search on bahn.de (station names when known, otherwise addresses).
export function bahnSearchUrl(fromName, toName, departure) {
  const pad = value => String(value).padStart(2, "0");
  const local = `${departure.getFullYear()}-${pad(departure.getMonth() + 1)}-${pad(departure.getDate())}T${pad(departure.getHours())}:${pad(departure.getMinutes())}:00`;
  const hash = new URLSearchParams({ sts: "true", so: fromName, zo: toName, hd: local });
  return `${BAHN_SEARCH_URL}#${hash}`;
}
