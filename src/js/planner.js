// Tour planning: finds the most time-efficient order of all selected orders, connected by public transport,
// respecting pickup windows, delivery deadlines, handover buffers and the daily rest period.
import { PLANNER_MAX_EXHAUSTIVE_ORDERS } from "./config.js";
import { calculate, driveOut, driveBack } from "./calculation.js";
import { townOf } from "./format.js";
import { geocode } from "./routing.js";
import { findConnection, selectedModes } from "./transit.js";

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;
const SAME_PLACE_KM = 0.3;
const MIN_WAIT_TO_SHOW_MIN = 1;
const REST_FIT_ATTEMPTS = 4;
const TRANSIT_RETRY_ATTEMPTS = 3;
const FALLBACK_DRIVE_SPEED_KMH = 75;
const FALLBACK_DRIVE_DETOUR = 1.25;
const LATE_PENALTY_MS = 1e12;
const EARTH_RADIUS_KM = 6371;
const DEG_TO_RAD = Math.PI / 180;

const addMinutes = (date, minutes) => new Date(date.getTime() + minutes * MS_PER_MINUTE);
const minutesBetween = (a, b) => (b - a) / MS_PER_MINUTE;

export function parseLocal(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso || "");
  return match ? new Date(+match[1], +match[2] - 1, +match[3], +match[4], +match[5]) : null;
}
const clockMinutes = hhmm => { const [h, m] = String(hhmm).split(":").map(Number); return h * MINUTES_PER_HOUR + (m || 0); };

function distanceKm(a, b) {
  const dLat = (b.lat - a.lat) * DEG_TO_RAD, dLon = (b.lon - a.lon) * DEG_TO_RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * DEG_TO_RAD) * Math.cos(b.lat * DEG_TO_RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

// ---------- Rest period (daily, may cross midnight) ----------
function restIntervals(around, settings) {
  const from = clockMinutes(settings.restFrom), to = clockMinutes(settings.restTo);
  const lengthMin = (to - from + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const intervals = [];
  for (let dayOffset = -1; dayOffset <= 2; dayOffset++) {
    const day = new Date(around.getFullYear(), around.getMonth(), around.getDate() + dayOffset);
    const start = addMinutes(day, from);
    intervals.push({ start, end: addMinutes(start, lengthMin) });
  }
  return intervals;
}

// Earliest start >= t so that [start, start + duration] lies outside the rest period.
export function fitOutsideRest(t, durationMin, settings) {
  let start = t, rest = null;
  for (let attempt = 0; attempt < REST_FIT_ATTEMPTS; attempt++) {
    const next = restIntervals(start, settings).find(interval => interval.end > start);
    if (!next) break;
    const startsInRest = start >= next.start;
    const runsIntoRest = addMinutes(start, durationMin) > next.start;
    if (!startsInRest && !runsIntoRest) break;
    rest = { start: rest?.start ?? start, end: next.end };
    start = next.end;
  }
  return { start, rest };
}

// ---------- Places ----------
async function placeFor(address, cache, onProgress) {
  if (!address) return null;
  if (!cache.has(address)) {
    onProgress?.(`Suche Adresse: ${townOf(address)} …`);
    cache.set(address, await geocode(address));
  }
  const coord = cache.get(address);
  return coord ? { address, label: townOf(address), coord, approximate: !!coord.approximate } : null;
}

async function buildStops(orders, startAddress, endAddress, onProgress) {
  const cache = new Map();
  const problems = [];
  const start = await placeFor(startAddress, cache, onProgress);
  const end = await placeFor(endAddress || startAddress, cache, onProgress);
  if (!start) problems.push(`Startort nicht gefunden: ${startAddress || "leer"}`);
  for (const place of [start, end]) if (place?.approximate) problems.push(`Adresse nur ungefähr gefunden (Ortsmitte): ${place.address}`);
  if (!end) problems.push(`Zielort nicht gefunden: ${endAddress || startAddress || "leer"}`);
  const stops = [];
  for (const order of orders) {
    const pickup = await placeFor(order.start, cache, onProgress);
    const delivery = await placeFor(order.destination, cache, onProgress);
    const returnDelivery = order.abcTour ? (await placeFor(order.returnDestination, cache, onProgress)) ?? pickup : null;
    if (!pickup || !delivery) { problems.push(`Adresse von Auftrag ${order.id} nicht gefunden – nicht eingeplant.`); continue; }
    if (order.abcTour && !order.returnDestination) problems.push(`Auftrag ${order.id}: Ziel der Rücktour unbekannt, angenommen: zurück zum Start.`);
    stops.push({ order, pickup, delivery, returnDelivery, exit: returnDelivery ?? delivery });
  }
  return { start, end, stops, problems };
}

// ---------- Simulation of one sequence ----------
function fallbackDriveMinutes(from, to) {
  return distanceKm(from.coord, to.coord) * FALLBACK_DRIVE_DETOUR / FALLBACK_DRIVE_SPEED_KMH * MINUTES_PER_HOUR;
}

async function simulate(sequence, context, connect) {
  const { start, end, startTime, settings } = context;
  const steps = [];
  let now = startTime, here = start, lateCount = 0;

  const pushRest = (rest, place) => { if (rest) steps.push({ type: "rest", start: rest.start, end: rest.end, place: place.label, at: place }); };
  const pushWait = (until, place) => {
    if (minutesBetween(now, until) >= MIN_WAIT_TO_SHOW_MIN) steps.push({ type: "wait", start: now, end: until, place: place.label, at: place });
  };

  async function travelTo(target) {
    if (distanceKm(here.coord, target.coord) < SAME_PLACE_KM) { here = target; return; }
    let departure = now;
    for (let attempt = 0; attempt < TRANSIT_RETRY_ATTEMPTS; attempt++) {
      const ready = fitOutsideRest(departure, 0, settings);
      pushRest(ready.rest, here);
      if (ready.rest) now = ready.start;
      departure = ready.start;
      const connection = await connect(here, target, departure);
      const fit = fitOutsideRest(connection.start, minutesBetween(connection.start, connection.end), settings);
      if (fit.start.getTime() === connection.start.getTime() || attempt === TRANSIT_RETRY_ATTEMPTS - 1) {
        pushWait(connection.start, here);
        steps.push({ type: "transit", start: connection.start, end: connection.end, from: here, to: target, connection });
        now = connection.end; here = target;
        return;
      }
      pushWait(fit.rest.start, here);
      pushRest(fit.rest, here);
      now = fit.start; departure = fit.start;
    }
  }

  function drive(order, from, to, earliestIso, deadlineIso, minutes, legLabel) {
    const driveMinutes = minutes ?? fallbackDriveMinutes(from, to);
    const earliest = parseLocal(earliestIso);
    const ready = earliest && earliest > now ? earliest : now;
    pushWait(ready, from);
    now = ready;
    const fit = fitOutsideRest(now, settings.pickupBufferMin + driveMinutes + settings.deliveryBufferMin, settings);
    pushRest(fit.rest, from);
    const handoverStart = fit.start;
    const departure = addMinutes(handoverStart, settings.pickupBufferMin);
    const arrival = addMinutes(departure, driveMinutes);
    const done = addMinutes(arrival, settings.deliveryBufferMin);
    const deadline = parseLocal(deadlineIso);
    const late = !!deadline && arrival > deadline;
    if (late) lateCount++;
    steps.push({ type: "drive", start: handoverStart, departure, arrival, end: done, from, to, order, legLabel, deadline, late,
      estimatedTime: minutes == null });
    now = done; here = to;
  }

  for (const stop of sequence) {
    const { order } = stop;
    await travelTo(stop.pickup);
    drive(order, stop.pickup, stop.delivery, order.pickupEarliest, order.arrivalLatest, driveOut(order, settings).minutes, order.abcTour ? "Hin" : "");
    if (order.abcTour) {
      drive(order, stop.delivery, stop.returnDelivery, order.returnPickupEarliest, order.returnArrivalLatest, driveBack(order, settings).minutes, "Rück");
    }
  }
  await travelTo(end);
  return { steps, endTime: now, lateCount };
}

// ---------- Totals ----------
export function summarize(result, sequence, startTime) {
  const sum = type => result.steps.filter(step => step.type === type).reduce((total, step) => total + minutesBetween(step.start, step.end), 0);
  const payout = sequence.reduce((total, stop) => total + calculate(stop.order).payout, 0);
  const totalMin = minutesBetween(startTime, result.endTime);
  const restMin = sum("rest");
  const activeHours = (totalMin - restMin) / MINUTES_PER_HOUR;
  return { totalMin, driveMin: sum("drive"), transitMin: sum("transit"), waitMin: sum("wait"), restMin, payout,
    perHour: activeHours > 0 ? payout / activeHours : null, lateCount: result.lateCount, endTime: result.endTime };
}

// ---------- Search ----------
function* permutations(items) {
  if (items.length <= 1) { yield items.slice(); return; }
  for (let index = 0; index < items.length; index++) {
    const rest = [...items.slice(0, index), ...items.slice(index + 1)];
    for (const tail of permutations(rest)) yield [items[index], ...tail];
  }
}

const score = result => result.lateCount * LATE_PENALTY_MS + result.endTime.getTime();

// Estimates transit durations once per pair, so thousands of orders can be compared quickly.
async function buildDurationMatrix(context, onProgress) {
  const { start, end, stops, startTime, settings } = context;
  const reference = fitOutsideRest(startTime, 0, settings).start;
  const pairs = [];
  for (const target of stops) pairs.push([start, target.pickup]);
  for (const source of stops) {
    for (const target of stops) if (source !== target) pairs.push([source.exit, target.pickup]);
    pairs.push([source.exit, end]);
  }
  const durations = new Map();
  let done = 0;
  for (const [from, to] of pairs) {
    onProgress?.(`Bahnverbindungen prüfen ${++done}/${pairs.length} …`);
    const key = `${from.address}|${to.address}`;
    if (durations.has(key) || distanceKm(from.coord, to.coord) < SAME_PLACE_KM) continue;
    const connection = await findConnection(from.coord, to.coord, reference, { modes: selectedModes(settings) });
    durations.set(key, { minutes: minutesBetween(connection.start, connection.end), estimated: connection.estimated });
  }
  return async (from, to, departure) => {
    const known = durations.get(`${from.address}|${to.address}`);
    const minutes = known?.minutes ?? 0;
    return { start: departure, end: addMinutes(departure, minutes), legs: [], transfers: null, estimated: true };
  };
}

// Plans the tour. With orderIds the given order is used; otherwise the best order is searched.
export async function planTour({ orders, startAddress, endAddress, startTime, settings, orderIds, onProgress }) {
  const { start, end, stops, problems } = await buildStops(orders, startAddress, endAddress, onProgress);
  if (!start || !end) return { problems, steps: [], sequence: [] };
  if (!selectedModes(settings).length) problems.push("Keine Verkehrsmittel ausgewählt – Wege zwischen den Fahrten nur grob geschätzt.");
  const context = { start, end, stops, startTime, settings };

  let sequence;
  if (orderIds?.length) {
    sequence = orderIds.map(id => stops.find(stop => stop.order.id === id)).filter(Boolean);
    sequence.push(...stops.filter(stop => !sequence.includes(stop)));
  } else if (stops.length <= PLANNER_MAX_EXHAUSTIVE_ORDERS) {
    const estimate = await buildDurationMatrix(context, onProgress);
    onProgress?.("Beste Reihenfolge berechnen …");
    let best = null;
    for (const candidate of permutations(stops)) {
      const result = await simulate(candidate, context, estimate);
      if (!best || score(result) < score(best.result)) best = { candidate, result };
    }
    sequence = best ? best.candidate : [];
  } else {
    problems.push(`Mehr als ${PLANNER_MAX_EXHAUSTIVE_ORDERS} Aufträge: Reihenfolge nach Abholzeit statt vollständiger Optimierung.`);
    sequence = [...stops].sort((a, b) => (parseLocal(a.order.pickupEarliest) ?? 0) - (parseLocal(b.order.pickupEarliest) ?? 0));
  }

  onProgress?.("Genaue Verbindungen abrufen …");
  const modes = selectedModes(settings);
  const result = await simulate(sequence, context, (from, to, departure) => findConnection(from.coord, to.coord, departure, { modes, detailed: true }));
  if (result.steps.some(step => step.type === "transit" && step.connection.estimated)) {
    problems.push("Mindestens eine Bahnverbindung ist nur geschätzt (Transitous nicht erreichbar oder keine Verbindung gefunden).");
  }
  return { sequence, steps: result.steps, totals: summarize(result, sequence, startTime), problems };
}
