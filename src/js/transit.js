// Public transport connections via Transitous (MOTIS 2 API), with a rough fallback estimate.
import {
  LEG_KIND_BY_MODE, TRANSIT_MODE_GROUPS, TRANSITOUS_PLAN_URL, TRANSITOUS_MAX_ACCESS_SECONDS, TRANSIT_FALLBACK_SPEED_KMH, TRANSIT_FALLBACK_DETOUR_FACTOR,
  TRANSIT_FALLBACK_OVERHEAD_MIN, BAHN_SEARCH_URL,
} from "./config.js";

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
const EARTH_RADIUS_KM = 6371;
const DEG_TO_RAD = Math.PI / 180;
const WALK_MODE = "WALK";
const POLYLINE_CHUNK_BITS = 5;
const POLYLINE_CHUNK_MASK = 0x1f;
const POLYLINE_CONTINUE_FLAG = 0x20;
const POLYLINE_ASCII_OFFSET = 63;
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

// MOTIS modes for the transport groups switched on in the settings.
export function selectedModes(settings) {
  return TRANSIT_MODE_GROUPS.filter(group => settings.transitGroups[group.key]).flatMap(group => group.modes);
}

// Google encoded polyline -> [[lat, lon], ...]
export function decodePolyline(encoded, precision) {
  const factor = 10 ** precision;
  const points = [];
  let index = 0, lat = 0, lon = 0;
  const nextValue = () => {
    let result = 0, shift = 0, byte;
    do {
      byte = encoded.charCodeAt(index++) - POLYLINE_ASCII_OFFSET;
      result |= (byte & POLYLINE_CHUNK_MASK) << shift;
      shift += POLYLINE_CHUNK_BITS;
    } while (byte >= POLYLINE_CONTINUE_FLAG);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < encoded.length) {
    lat += nextValue();
    lon += nextValue();
    points.push([lat / factor, lon / factor]);
  }
  return points;
}

function legShape(leg) {
  const geometry = leg.legGeometry;
  if (!geometry?.points) return [[leg.from.lat, leg.from.lon], [leg.to.lat, leg.to.lon]];
  return decodePolyline(geometry.points, geometry.precision);
}

export const legKind = mode => LEG_KIND_BY_MODE[mode] ?? "other";

// All legs incl. walking, in travel order, with kind, line name, stops, times and (optionally) shape.
function describeLegs(legs, withShapes) {
  return legs.map(leg => ({
    kind: legKind(leg.mode),
    name: leg.mode === WALK_MODE ? "" : (leg.displayName || leg.routeShortName || leg.tripShortName || leg.mode),
    headsign: leg.headsign || "",
    from: leg.from?.name || "", to: leg.to?.name || "",
    fromTrack: leg.from?.track || leg.from?.scheduledTrack || "", toTrack: leg.to?.track || leg.to?.scheduledTrack || "",
    start: new Date(leg.startTime), end: new Date(leg.endTime),
    distance: leg.distance ?? null,
    points: withShapes ? legShape(leg) : null,
  }));
}

// Earliest-arriving connection departing at or after `departure`. Falls back to an estimate on any failure.
// options.modes: MOTIS modes (empty -> no transit possible); options.detailed: return leg geometry for the map.
export async function findConnection(from, to, departure, { modes, detailed = false } = {}) {
  const modeList = (modes ?? []).join(",");
  const key = `${from.lat},${from.lon}|${to.lat},${to.lon}|${departure.toISOString()}|${modeList}|${detailed}`;
  if (cache.has(key)) return cache.get(key);
  if (modes && !modes.length) return estimateConnection(from, to, departure);
  const params = new URLSearchParams({
    fromPlace: `${from.lat},${from.lon}`, toPlace: `${to.lat},${to.lon}`, time: departure.toISOString(),
    maxPreTransitTime: TRANSITOUS_MAX_ACCESS_SECONDS, maxPostTransitTime: TRANSITOUS_MAX_ACCESS_SECONDS, language: "de",
    detailedLegs: String(detailed),
  });
  if (modeList) params.set("transitModes", modeList);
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
      ? { start: new Date(best.startTime), end: new Date(best.endTime), transfers: best.transfers ?? 0,
          legs: describeLegs(best.legs || [], detailed), estimated: false }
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
