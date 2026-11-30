// Mini map for one day of the tour (Leaflet, embedded in vendor/).
import { MAP_TILE_URL, MAP_TILE_ATTRIBUTION, MAP_MAX_ZOOM, MAP_FIT_PADDING_PX, MAP_DRIVE_LINE, LEG_KINDS } from "./config.js";
import { escapeHtml as esc } from "./format.js";
import { routeShape } from "./routing.js";

const LINE_OPACITY = 0.9;
const lineStyle = style => ({ opacity: LINE_OPACITY, lineCap: "round", ...style });
const MARKER_SIZE_PX = 24;

let map = null;
let layer = null;
let drawToken = 0;

function marker(point, text, kind, title) {
  const icon = L.divIcon({ className: "", html: `<span class="map-pin ${kind}" title="${esc(title)}">${esc(text)}</span>`,
    iconSize: [MARKER_SIZE_PX, MARKER_SIZE_PX], iconAnchor: [MARKER_SIZE_PX / 2, MARKER_SIZE_PX / 2] });
  return L.marker(point, { icon, title });
}

export function initMap(container) {
  if (map || typeof L === "undefined") return;
  map = L.map(container, { zoomControl: false, attributionControl: true });
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  L.tileLayer(MAP_TILE_URL, { maxZoom: MAP_MAX_ZOOM, attribution: MAP_TILE_ATTRIBUTION }).addTo(map);
  layer = L.layerGroup().addTo(map);
}

const coordOf = place => [place.coord.lat, place.coord.lon];

// Legend entries for the kinds actually drawn.
function legendHtml(kinds) {
  const swatch = style => `<svg width="28" height="8" aria-hidden="true"><line x1="2" y1="4" x2="26" y2="4" stroke="${style.color}" stroke-width="${Math.min(style.weight, 5)}" stroke-dasharray="${style.dashArray ?? ""}" stroke-linecap="round"/></svg>`;
  const entries = [["Autofahrt", MAP_DRIVE_LINE], ...[...kinds].map(kind => [LEG_KINDS[kind].label, LEG_KINDS[kind].line])];
  return entries.map(([label, style]) => `<span>${swatch(style)}${esc(label)}</span>`).join("");
}

// Draws all steps of one day: drives along the road, each public transport leg in the style of its kind.
export async function showSteps(steps, legendContainer) {
  if (!map) return;
  const token = ++drawToken;
  layer.clearLayers();
  const bounds = [];
  const addMarker = (place, text, kind, title) => { layer.addLayer(marker(coordOf(place), text, kind, title)); bounds.push(coordOf(place)); };
  const kindsDrawn = new Set();

  for (const step of steps) {
    if (step.type === "drive") {
      const shape = await routeShape(step.from.coord, step.to.coord);
      if (token !== drawToken) return;   // a newer day was selected meanwhile
      layer.addLayer(L.polyline(shape, lineStyle(MAP_DRIVE_LINE)));
      bounds.push(...shape);
      addMarker(step.from, "A", "pickup", `Abholung #${step.order.id}`);
      addMarker(step.to, "B", "delivery", `Übergabe #${step.order.id}`);
    } else if (step.type === "transit") {
      const legs = step.connection.legs.filter(leg => leg.points?.length);
      const drawn = legs.length ? legs : [{ kind: "other", points: [coordOf(step.from), coordOf(step.to)] }];
      for (const leg of drawn) {
        layer.addLayer(L.polyline(leg.points, lineStyle(LEG_KINDS[leg.kind].line)));
        bounds.push(...leg.points);
        kindsDrawn.add(leg.kind);
      }
    } else if (step.type === "rest" && step.at) {
      addMarker(step.at, "R", "rest", `Ruhezeit in ${step.place}`);
    }
  }
  if (legendContainer) legendContainer.innerHTML = legendHtml(kindsDrawn);
  map.invalidateSize();
  if (bounds.length) map.fitBounds(bounds, { padding: [MAP_FIT_PADDING_PX, MAP_FIT_PADDING_PX] });
}
