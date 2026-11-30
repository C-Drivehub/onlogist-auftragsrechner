// Persistence in the browser's localStorage. Everything stays on this device.
import { STORAGE_KEYS, DEFAULT_SETTINGS } from "./config.js";

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    return fallback;
  }
}
function writeJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { /* storage full or blocked */ }
}

// state document: { orders: Order[], activeId: string|null }
export const loadState = () => readJson(STORAGE_KEYS.state, { orders: [], activeId: null });
export const saveState = state => writeJson(STORAGE_KEYS.state, { orders: state.orders, activeId: state.activeId });

// API key document: plain string
export function loadApiKey() {
  try { return localStorage.getItem(STORAGE_KEYS.apiKey) || ""; } catch (error) { return ""; }
}
export function saveApiKey(apiKey) {
  try { localStorage.setItem(STORAGE_KEYS.apiKey, apiKey); } catch (error) { /* ignore */ }
}

// usage document: { screenshots, inputTokens, outputTokens, costUsd }
export const loadUsage = () => readJson(STORAGE_KEYS.usage, { screenshots: 0, inputTokens: 0, outputTokens: 0, costUsd: 0 });
export const saveUsage = usage => writeJson(STORAGE_KEYS.usage, usage);

// geocache document: { addressKey, lat, lon }  (one entry per address)
export const loadGeocache = () => readJson(STORAGE_KEYS.geocache, {});
export const saveGeocache = geocache => writeJson(STORAGE_KEYS.geocache, geocache);

// settings document: { homeAddress, restFrom, restTo, pickupBufferMin, deliveryBufferMin, driveSurchargePct, transitGroups }
export function loadSettings() {
  const stored = readJson(STORAGE_KEYS.settings, {});
  return { ...DEFAULT_SETTINGS, ...stored, transitGroups: { ...DEFAULT_SETTINGS.transitGroups, ...stored.transitGroups } };
}
export const saveSettings = settings => writeJson(STORAGE_KEYS.settings, settings);

// tour document: { startAddress, endAddress, startTime, orderIds }
export const loadTour = () => readJson(STORAGE_KEYS.tour, { startAddress: "", endAddress: "", startTime: "", orderIds: [] });
export const saveTour = tour => writeJson(STORAGE_KEYS.tour, tour);
