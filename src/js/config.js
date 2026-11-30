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

// --- Public transport (Transitous, MOTIS 2 API) ---
export const TRANSITOUS_PLAN_URL = "https://api.transitous.org/api/v6/plan";
export const TRANSITOUS_SOURCES_URL = "https://transitous.org/sources/";
export const TRANSITOUS_MAX_ACCESS_SECONDS = 1800;      // walking to/from stops, each side
export const TRANSIT_FALLBACK_SPEED_KMH = 60;           // rough estimate if Transitous is unreachable
export const TRANSIT_FALLBACK_DETOUR_FACTOR = 1.35;
export const TRANSIT_FALLBACK_OVERHEAD_MIN = 20;
export const BAHN_SEARCH_URL = "https://www.bahn.de/buchung/fahrplan/suche";

// Selectable transport groups -> MOTIS modes. Coach (e.g. Flixbus) is off by default: not covered by the BahnCard 100.
export const TRANSIT_MODE_GROUPS = [
  { key: "longDistance", label: "ICE/IC/EC", modes: ["HIGHSPEED_RAIL", "LONG_DISTANCE"] },
  { key: "regional", label: "Regionalzug", modes: ["REGIONAL_FAST_RAIL", "REGIONAL_RAIL", "RAIL"] },
  { key: "suburban", label: "S-Bahn", modes: ["SUBURBAN"] },
  { key: "urban", label: "U-Bahn/Tram", modes: ["SUBWAY", "METRO", "TRAM"] },
  { key: "bus", label: "Bus", modes: ["BUS"] },
  { key: "coach", label: "Fernbus", modes: ["COACH"] },
  { key: "night", label: "Nachtzug", modes: ["NIGHT_RAIL"] },
  { key: "ferry", label: "Fähre", modes: ["FERRY"] },
];
const DEFAULT_TRANSIT_GROUPS_OFF = ["coach"];

// --- Map ---
export const MAP_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const MAP_TILE_ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
export const MAP_MAX_ZOOM = 18;
export const MAP_FIT_PADDING_PX = 24;
// Leg kinds of a public transport connection: label for the timeline, line style for the map.
export const LEG_KINDS = {
  walk: { label: "Fußweg", line: { color: "#8a968f", weight: 3, dashArray: "1 7" } },
  long: { label: "Fernzug", line: { color: "#c8621a", weight: 6 } },
  regional: { label: "Regionalzug", line: { color: "#f28a3c", weight: 5 } },
  urban: { label: "S-/U-Bahn, Tram", line: { color: "#f28a3c", weight: 4, dashArray: "10 5" } },
  bus: { label: "Bus", line: { color: "#7a4415", weight: 4, dashArray: "4 5" } },
  other: { label: "Sonstiges", line: { color: "#5b7166", weight: 4, dashArray: "6 6" } },
};
export const LEG_KIND_BY_MODE = {
  WALK: "walk", HIGHSPEED_RAIL: "long", LONG_DISTANCE: "long", NIGHT_RAIL: "long",
  REGIONAL_FAST_RAIL: "regional", REGIONAL_RAIL: "regional", RAIL: "regional",
  SUBURBAN: "urban", SUBWAY: "urban", METRO: "urban", TRAM: "urban",
  BUS: "bus", COACH: "bus",
};
export const MAP_DRIVE_LINE = { color: "#2f9a68", weight: 6 };

// --- Tour planning ---
export const PLANNER_MAX_EXHAUSTIVE_ORDERS = 7;          // 7! = 5040 permutations
export const DEFAULT_SETTINGS = {
  homeAddress: "",
  restFrom: "22:00",
  restTo: "06:00",
  pickupBufferMin: 15,
  deliveryBufferMin: 20,
  driveSurchargePct: 15,      // added to OSRM free-flow driving times
  transitGroups: Object.fromEntries(TRANSIT_MODE_GROUPS.map(group => [group.key, !DEFAULT_TRANSIT_GROUPS_OFF.includes(group.key)])),
};

// --- Images ---
export const MAX_IMAGE_EDGE_PX = 1600;
export const IMAGE_JPEG_QUALITY = 0.85;

// --- Local storage ---
export const STORAGE_KEYS = {
  state: "oar.state.v1",
  apiKey: "oar.apiKey.v1",
  usage: "oar.usage.v1",
  geocache: "oar.geocache.v1",
  settings: "oar.settings.v1",
  tour: "oar.tour.v1",
};

// --- Share target (must match sw.js and manifest) ---
export const SHARE_INBOX_CACHE = "oar-share-inbox-v1";
export const SHARE_QUERY_PARAM = "shared";
