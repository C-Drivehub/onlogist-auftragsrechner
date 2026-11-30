// Entry point: wires inputs, share target, extraction, routing and rendering together.
import { ANTHROPIC_CONSOLE_URL } from "./config.js";
import { toNumber } from "./format.js";
import { loadState, saveState, loadApiKey, saveApiKey, loadUsage, saveUsage, loadSettings, saveSettings } from "./storage.js";
import { extractOrders, normalizeOrder, costUsd, ExtractionError } from "./extraction.js";
import { enrichWithRoute } from "./routing.js";
import { state, mergeOrder, findOrder, removeOrder, selectNeighbour } from "./orders.js";
import { render, updatePanel, setStatus, renderRules, renderUsage } from "./ui.js";
import { wasOpenedByShare, takeSharedFiles } from "./share-inbox.js";
import { initTourView, refreshTourInputs, showTourHint } from "./tour-view.js";
import { renderAddressFields, readAddressFields } from "./address-fields.js";
import { renderModeChips, bindModeChips } from "./mode-chips.js";

const $ = id => document.getElementById(id);
const SWIPE_MIN_DISTANCE_PX = 60;
const SWIPE_MAX_SLOPE = 0.6;   // allowed vertical movement relative to horizontal movement
const ERROR_MESSAGES = {
  auth: "API-Schlüssel ungültig – bitte in den Einstellungen prüfen.",
  busy: "Claude ist gerade ausgelastet – bitte gleich nochmal versuchen.",
  offline: "Keine Internetverbindung.",
};

const persist = () => saveState(state);

// ---------- Screenshot processing ----------
async function processFiles(fileList) {
  const files = [...fileList].filter(file => file.type.startsWith("image/"));
  if (!files.length) { setStatus("Keine Bilder gewählt.", true); return; }
  const apiKey = loadApiKey();
  if (!apiKey) { setStatus("Bitte zuerst den API-Schlüssel eintragen.", true); openSettings(); return; }

  const usage = loadUsage();
  const touched = [];
  let failed = 0;
  for (let index = 0; index < files.length; index++) {
    setStatus(`Lese Screenshot ${index + 1} von ${files.length} …`);
    try {
      const { rawOrders, usage: tokens } = await extractOrders(files[index], apiKey);
      usage.screenshots += 1;
      usage.inputTokens += tokens.input_tokens;
      usage.outputTokens += tokens.output_tokens;
      usage.costUsd += costUsd(tokens);
      for (const raw of rawOrders) {
        const order = normalizeOrder(raw);
        if (order) touched.push(mergeOrder(order));
      }
    } catch (error) {
      if (error instanceof ExtractionError && ERROR_MESSAGES[error.kind]) { saveUsage(usage); setStatus(ERROR_MESSAGES[error.kind], true); render(); return; }
      failed++;
    }
  }
  saveUsage(usage);
  const uniqueIds = [...new Set(touched.map(order => order.id))];
  if (uniqueIds.length) state.activeId = uniqueIds[0];
  persist(); render();

  const found = uniqueIds.length ? `${uniqueIds.length} ${uniqueIds.length > 1 ? "Aufträge" : "Auftrag"} erkannt` : "Kein vollständiger Auftrag erkannt";
  setStatus(failed ? `${found}, ${failed} Bild(er) nicht lesbar.` : `${found}.`, failed > 0 || !uniqueIds.length);

  for (const order of touched) await enrichWithRoute(order);   // driving times arrive a bit later
  persist(); render();
}

// ---------- Settings ----------
const SETTINGS_FIELDS = {   // input id -> [settings key, is number]
  setRestFrom: ["restFrom", false],
  setRestTo: ["restTo", false],
  setPickupBuffer: ["pickupBufferMin", true],
  setDeliveryBuffer: ["deliveryBufferMin", true],
  setDriveSurcharge: ["driveSurchargePct", true],
};
function openSettings() {
  $("apiKeyInput").value = loadApiKey();
  const settings = loadSettings();
  for (const [inputId, [key]] of Object.entries(SETTINGS_FIELDS)) $(inputId).value = settings[key];
  renderAddressFields($("setHomeFields"), "setHome", settings.homeAddress);
  renderModeChips($("settingsModes"));
  renderUsage(loadUsage());
  $("settingsDialog").showModal();
}
$("settingsButton").addEventListener("click", openSettings);
$("settingsClose").addEventListener("click", () => $("settingsDialog").close());
$("settingsSave").addEventListener("click", () => {
  saveApiKey($("apiKeyInput").value.trim());
  const settings = loadSettings();
  for (const [inputId, [key, isNumber]] of Object.entries(SETTINGS_FIELDS)) {
    const value = $(inputId).value.trim();
    if (!value) continue;
    settings[key] = isNumber ? (toNumber(value) ?? settings[key]) : value;
  }
  settings.homeAddress = readAddressFields("setHome");
  saveSettings(settings);
  $("settingsDialog").close();
  refreshTourInputs();
  render();
  setStatus("Einstellungen gespeichert.");
});
bindModeChips($("settingsModes"));
$("consoleLink").href = ANTHROPIC_CONSOLE_URL;
$("consoleLink").textContent = ANTHROPIC_CONSOLE_URL.replace("https://", "");

// ---------- Views (orders / tour) ----------
document.querySelector(".views").addEventListener("click", event => {
  const button = event.target.closest("[data-view]");
  if (!button) return;
  const view = button.dataset.view;
  document.querySelectorAll("[data-view]").forEach(other => other.setAttribute("aria-selected", String(other === button)));
  $("ordersView").hidden = view !== "orders";
  $("tourView").hidden = view !== "tour";
  document.body.classList.toggle("tour-mode", view === "tour");
  if (view === "tour") showTourHint();
});

// ---------- Inputs ----------
$("fileInput").addEventListener("change", event => {
  if (event.target.files.length) processFiles(event.target.files);
  event.target.value = "";
});
$("tabs").addEventListener("click", event => {
  const tab = event.target.closest("[data-tab]");
  if (!tab) return;
  state.activeId = tab.dataset.tab; persist(); render();
});
$("panel").addEventListener("input", event => {
  const input = event.target.closest("[data-in]");
  if (!input) return;
  const card = input.closest(".order");
  const order = findOrder(card.dataset.id);
  if (!order) return;
  order[input.dataset.in] = input.value.trim() === "" ? null : toNumber(input.value);
  updatePanel(card, order); persist();
});

// Remove with confirmation dialog
const confirmDialog = $("confirmDialog");
let pendingRemoval = null;
$("panel").addEventListener("click", event => {
  if (!event.target.closest("[data-remove]")) return;
  pendingRemoval = event.target.closest(".order").dataset.id;
  $("confirmText").textContent = `Auftrag ${pendingRemoval} entfernen?`;
  confirmDialog.showModal();
});
$("confirmNo").addEventListener("click", () => confirmDialog.close());
$("confirmYes").addEventListener("click", () => {
  confirmDialog.close();
  removeOrder(pendingRemoval); persist(); render(); setStatus("");
});

// Swipe left/right switches orders
let swipeStart = null;
$("panel").addEventListener("touchstart", event => {
  swipeStart = event.target.closest("input") ? null : { x: event.touches[0].clientX, y: event.touches[0].clientY };
}, { passive: true });
$("panel").addEventListener("touchend", event => {
  if (!swipeStart) return;
  const dx = event.changedTouches[0].clientX - swipeStart.x;
  const dy = event.changedTouches[0].clientY - swipeStart.y;
  swipeStart = null;
  if (Math.abs(dx) < SWIPE_MIN_DISTANCE_PX || Math.abs(dy) > Math.abs(dx) * SWIPE_MAX_SLOPE) return;
  if (selectNeighbour(dx < 0 ? 1 : -1)) { persist(); render(); }
}, { passive: true });

// ---------- Start ----------
Object.assign(state, loadState());
renderRules();
render();
initTourView();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js");
if (wasOpenedByShare()) takeSharedFiles().then(files => files.length && processFiles(files));
