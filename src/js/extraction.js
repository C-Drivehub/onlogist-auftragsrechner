// Screenshot -> order data, using the Claude API (Haiku) directly from the browser.
import {
  CLAUDE_API_URL, CLAUDE_API_VERSION, CLAUDE_MODEL, CLAUDE_MAX_OUTPUT_TOKENS,
  CLAUDE_PRICE_INPUT_USD_PER_MTOK, CLAUDE_PRICE_OUTPUT_USD_PER_MTOK, MAX_IMAGE_EDGE_PX, IMAGE_JPEG_QUALITY,
} from "./config.js";
import { toNumber } from "./format.js";

const TOKENS_PER_MTOK = 1_000_000;
const LEG_COUNT_ABC_TOUR = 2;

export const EXTRACTION_PROMPT = `Du liest einen Screenshot von Onlogist (portal.onlogist.com). Es ist entweder die Auftragsbörse (Liste mit "Id-#:") oder die Detailansicht eines Auftrags (Überschrift "Auftrag Id-#… (Hin-/Rücktour)" mit Tabelle).
Extrahiere NUR Aufträge, die vollständig im Bild zu sehen sind: Id-#, Startort, Zielort und Entfernung müssen komplett lesbar sein. Aufträge, die oben oder unten abgeschnitten sind, lässt du komplett weg.
Felder, die nicht vorhanden sind, setzt du auf null – nichts erfinden.
Datumsangaben als "YYYY-MM-DDTHH:MM" (bei Zeitfenstern wie "08:30 Uhr - 16:00" den Anfang). Fehlt bei "Annehmbar bis" das Jahr, ergänze es aus den anderen Daten des Auftrags.
Adressen ohne Firmen- oder Personennamen, nur Straße, PLZ und Ort.
"Entfernung: 82 km (Transporter)" bedeutet onlogistKm=82 und vehicleType="Transporter". Preise als Zahl in Euro (63,70 € -> 63.70). listPrice ist der Listenpreis. Steht dort "Ihr Vorschlag: 240,00 €", ist offerPrice=240.0, sonst null.
A-B-C-Touren (Hin- und Rücktour): "A-B-C Tour" oder "(Hin-/Rücktour)" bedeutet abcTour=true. In der Detailansicht steht "Entfernung 492 km / 511 km": dann legKm=[492,511] und onlogistKm=1003. In der Börsenliste steht nur die Summe: legKm=null. "Zielort Rücktour" ist returnDestination, "Abholzeit Rücktour" ist returnPickupEarliest, "Ankunftszeit Rücktour" ist returnArrivalLatest.
Zusätzlich schätzt du carMinutes: die Pkw-Fahrzeit in Minuten vom Start- zum Zielort auf der schnellsten Route bei normalem Verkehr; bei bekanntem returnDestination ebenso carMinutesReturn vom Zielort zum Zielort der Rücktour, sonst null.
Antworte AUSSCHLIESSLICH mit JSON in genau diesem Format, ohne Erklärung:
{"orders":[{"id":"2802877","pickupEarliest":"2026-12-01T10:00","arrivalLatest":"2026-12-02T14:00","returnPickupEarliest":"2026-12-02T14:00","returnArrivalLatest":"2026-12-03T10:00","acceptUntil":null,"start":"August-Horch-Straße 1, 04519 Rackwitz","destination":"Industriestraße 2, 69207 Sandhausen","returnDestination":"E.-H.-Harms-Weg 1, 39171 Dodendorf","onlogistKm":1003,"legKm":[492,511],"vehicleType":"PKW","listPrice":203.03,"offerPrice":null,"abcTour":true,"appOnly":null,"carMinutes":290,"carMinutesReturn":300}]}`;

export class ExtractionError extends Error {
  constructor(kind, message) { super(message); this.kind = kind; }
}

// Downscales the screenshot to save tokens and returns base64 JPEG data.
export async function imageToBase64Jpeg(file) {
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, MAX_IMAGE_EDGE_PX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * ratio);
  canvas.height = Math.round(bitmap.height * ratio);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/jpeg", IMAGE_JPEG_QUALITY);
  return dataUrl.slice(dataUrl.indexOf(",") + 1);
}

function parseJson(text) {
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new ExtractionError("format", "Keine JSON-Antwort");
  return JSON.parse(text.slice(start, end + 1));
}

export function costUsd(usage) {
  return (usage.input_tokens * CLAUDE_PRICE_INPUT_USD_PER_MTOK + usage.output_tokens * CLAUDE_PRICE_OUTPUT_USD_PER_MTOK) / TOKENS_PER_MTOK;
}

// Returns { rawOrders, usage } for one screenshot.
export async function extractOrders(file, apiKey) {
  const imageData = await imageToBase64Jpeg(file);
  let response;
  try {
    response = await fetch(CLAUDE_API_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": CLAUDE_API_VERSION,
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: CLAUDE_MAX_OUTPUT_TOKENS,
        messages: [{ role: "user", content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: imageData } },
          { type: "text", text: EXTRACTION_PROMPT },
        ] }],
      }),
    });
  } catch (error) {
    throw new ExtractionError("offline", "Keine Verbindung zur Claude-API");
  }
  if (response.status === 401 || response.status === 403) throw new ExtractionError("auth", "API-Schlüssel ungültig");
  if (response.status === 429 || response.status === 529) throw new ExtractionError("busy", "Claude-API ausgelastet");
  if (!response.ok) throw new ExtractionError("http", `Claude-API Fehler ${response.status}`);
  const body = await response.json();
  const text = (body.content || []).filter(part => part.type === "text").map(part => part.text).join("");
  return { rawOrders: parseJson(text).orders || [], usage: body.usage || { input_tokens: 0, output_tokens: 0 } };
}

// Cleans one raw order from Claude. Returns null for incomplete (cut-off) entries.
export function normalizeOrder(raw) {
  if (!raw || raw.id == null || !raw.start || !raw.destination) return null;
  const legKm = Array.isArray(raw.legKm) && raw.legKm.length === LEG_COUNT_ABC_TOUR && raw.legKm.every(v => toNumber(v) != null)
    ? raw.legKm.map(toNumber) : null;
  return {
    id: String(raw.id).replace(/\D/g, "") || String(raw.id),
    pickupEarliest: raw.pickupEarliest || null,
    arrivalLatest: raw.arrivalLatest || null,
    returnPickupEarliest: raw.returnPickupEarliest || null,
    returnArrivalLatest: raw.returnArrivalLatest || null,
    acceptUntil: raw.acceptUntil || null,
    start: String(raw.start),
    destination: String(raw.destination),
    returnDestination: raw.returnDestination ? String(raw.returnDestination) : null,
    onlogistKm: toNumber(raw.onlogistKm) ?? (legKm ? legKm[0] + legKm[1] : null),
    legKm,
    vehicleType: raw.vehicleType || null,
    listPrice: toNumber(raw.listPrice),
    offerPrice: toNumber(raw.offerPrice),
    abcTour: !!raw.abcTour || !!legKm,
    carMinutes: toNumber(raw.carMinutes),
    carMinutesReturn: toNumber(raw.carMinutesReturn),
  };
}
