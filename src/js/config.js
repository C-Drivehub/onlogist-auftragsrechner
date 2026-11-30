// Central configuration: business rules, external services and storage keys.

// --- Onlogist fees ---
export const COMMISSION_RATE = 0.15;
export const INSURANCE_BASE_FEE = 2.99;          // EUR per trip (basic tariff)
export const INSURANCE_RATE_PER_KM = 0.031;      // EUR per driven km
export const INSURANCE_MAX_PREMIUM = 24.00;      // EUR cap per trip, before insurance tax
export const INSURANCE_TAX_RATE = 0.19;          // Versicherungssteuer, added on top

// --- Driving time ---
export const TRANSPORTER_TIME_FACTOR = 1.10;
export const VEHICLE_TRANSPORTER = "Transporter";

// --- Claude API (screenshot extraction) ---
export const CLAUDE_API_URL = "https://api.anthropic.com/v1/messages";
export const CLAUDE_API_VERSION = "2023-06-01";
export const CLAUDE_MODEL = "claude-haiku-5-5";
export const CLAUDE_MAX_OUTPUT_TOKENS = 2000;
export const CLAUDE_PRICE_INPUT_USD_PER_MTOK = 0.10;
export const CLAUDE_PRICE_OUTPUT_USD_PER_MTOK = 0.50;
export const ANTHROPIC_CONSOLE_URL = "https://console.anthropic.com/settings/keys";

// --- OpenStreetMap services (driving time) ---
export const NOMINATIM_SEARCH_URL = "https://nominatim.openstreetmap.org/search";
export const NOMINATIM_MIN_INTERVAL_MS = 1100;   // usage policy: max. 1 request per second
export const NOMINATIM_COUNTRY_CODES = "de,at,ch,nl,be,lu,fr,pl,cz,dk";
export const OSRM_ROUTE_URL = "https://router.project-osrm.org/route/v1/driving/";

// --- Images ---
export const MAX_IMAGE_EDGE_PX = 1600;
export const IMAGE_JPEG_QUALITY = 0.85;

// --- Local storage ---
export const STORAGE_KEYS = {
  state: "oar.state.v1",
  apiKey: "oar.apiKey.v1",
  usage: "oar.usage.v1",
  geocache: "oar.geocache.v1",
};

// --- Share target (must match sw.js and manifest) ---
export const SHARE_INBOX_CACHE = "oar-share-inbox-v1";
export const SHARE_QUERY_PARAM = "shared";
