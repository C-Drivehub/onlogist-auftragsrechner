// Driving time via OpenStreetMap: Nominatim (address -> coordinates) and OSRM (route).
import { NOMINATIM_SEARCH_URL, NOMINATIM_MIN_INTERVAL_MS, NOMINATIM_COUNTRY_CODES, OSRM_ROUTE_URL } from "./config.js";
import { loadGeocache, saveGeocache } from "./storage.js";

const SECONDS_PER_MINUTE = 60;
let lastNominatimCall = 0;

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function geocode(address) {
  if (!address) return null;
  const cache = loadGeocache();
  if (cache[address]) return cache[address];
  const pause = lastNominatimCall + NOMINATIM_MIN_INTERVAL_MS - Date.now();
  if (pause > 0) await wait(pause);
  lastNominatimCall = Date.now();
  const url = `${NOMINATIM_SEARCH_URL}?format=json&limit=1&countrycodes=${NOMINATIM_COUNTRY_CODES}&q=${encodeURIComponent(address)}`;
  const response = await fetch(url, { headers: { "Accept-Language": "de" } });
  if (!response.ok) return null;
  const [hit] = await response.json();
  if (!hit) return null;
  const point = { lat: Number(hit.lat), lon: Number(hit.lon) };
  cache[address] = point;
  saveGeocache(cache);
  return point;
}

async function routeMinutes(fromAddress, toAddress) {
  const [from, to] = [await geocode(fromAddress), await geocode(toAddress)];
  if (!from || !to) return null;
  const response = await fetch(`${OSRM_ROUTE_URL}${from.lon},${from.lat};${to.lon},${to.lat}?overview=false`);
  if (!response.ok) return null;
  const body = await response.json();
  const seconds = body.routes?.[0]?.duration;
  return seconds ? Math.round(seconds / SECONDS_PER_MINUTE) : null;
}

// Adds routeMinutes / routeMinutesReturn to an order. Failures leave Claude's estimate in place.
export async function enrichWithRoute(order) {
  try {
    if (order.routeMinutes == null) order.routeMinutes = await routeMinutes(order.start, order.destination);
    if (order.abcTour && order.returnDestination && order.routeMinutesReturn == null) {
      order.routeMinutesReturn = await routeMinutes(order.destination, order.returnDestination);
    }
  } catch (error) { /* offline or service unavailable */ }
  return order;
}

const routeShapes = new Map();   // per session: "lat,lon|lat,lon" -> [[lat, lon], ...]

// Road geometry for the map (OSRM, simplified). Falls back to a straight line.
export async function routeShape(from, to) {
  const key = `${from.lat},${from.lon}|${to.lat},${to.lon}`;
  if (routeShapes.has(key)) return routeShapes.get(key);
  let shape = [[from.lat, from.lon], [to.lat, to.lon]];
  try {
    const response = await fetch(`${OSRM_ROUTE_URL}${from.lon},${from.lat};${to.lon},${to.lat}?overview=simplified&geometries=geojson`);
    if (response.ok) {
      const coordinates = (await response.json()).routes?.[0]?.geometry?.coordinates;
      if (coordinates?.length) shape = coordinates.map(([lon, lat]) => [lat, lon]);
    }
  } catch (error) { /* keep straight line */ }
  routeShapes.set(key, shape);
  return shape;
}
