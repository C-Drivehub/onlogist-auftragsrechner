// Tour view: inputs, planning, day selector with mini map, timeline and manual re-ordering.
import { TRANSITOUS_SOURCES_URL, LEG_KINDS } from "./config.js";
import { euro, escapeHtml as esc, formatDuration } from "./format.js";
import { loadSettings, loadTour, saveTour } from "./storage.js";
import { planTour } from "./planner.js";
import { bahnSearchUrl } from "./transit.js";
import { state } from "./orders.js";
import { renderCompactAddress, readAddressFields, formatAddress, isEmptyAddress } from "./address-fields.js";
import { renderModeChips, bindModeChips, selectedGroupLabels } from "./mode-chips.js";
import { initMap, showSteps } from "./tour-map.js";

const $ = id => document.getElementById(id);
const MS_PER_MINUTE = 60_000;
const STEP_LABELS = { transit: "Bahn", drive: "Fahrt", wait: "Warten", rest: "Ruhe" };
const weekdayFormat = new Intl.DateTimeFormat("de-DE", { weekday: "short" });
const timeFormat = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" });

let lastPlan = null;
let selectedDay = null;
let planning = false;

const formatTime = date => timeFormat.format(date);
const formatDay = date => `${weekdayFormat.format(date)} ${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.`;
const formatDayTime = date => `${formatDay(date)} ${formatTime(date)}`;
const minutesBetween = (a, b) => (b - a) / MS_PER_MINUTE;
const dayKey = date => date.toDateString();

function toLocalInputValue(date) {
  const pad = value => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// ---------- Rendering ----------
function stepHtml(step) {
  const endsOtherDay = dayKey(step.end) !== dayKey(step.start);
  const time = `${formatTime(step.start)} – ${endsOtherDay ? formatDayTime(step.end) : formatTime(step.end)}`;
  const duration = formatDuration(minutesBetween(step.start, step.end));
  let detail = "";
  if (step.type === "transit") {
    const connection = step.connection;
    const rides = connection.legs.filter(leg => leg.kind !== "walk");
    const fromName = rides[0]?.from || step.from.address;
    const toName = rides.at(-1)?.to || step.to.address;
    detail = `${esc(step.from.label)} → ${esc(step.to.label)}${connection.transfers != null ? ` · ${connection.transfers}× umsteigen` : ""}
      ${connection.legs.length ? `<ul class="legs-list">${connection.legs.map(legHtml).join("")}</ul>` : ""}
      ${connection.estimated ? `<span class="sub warn">geschätzt – keine Verbindungsdaten</span>` : ""}
      <a class="sub" href="${esc(bahnSearchUrl(fromName, toName, step.start))}" target="_blank" rel="noopener">bei bahn.de ansehen</a>`;
  } else if (step.type === "drive") {
    detail = `#${esc(step.order.id)}${step.legLabel ? ` (${esc(step.legLabel)})` : ""}: ${esc(step.from.label)} → ${esc(step.to.label)}
      <span class="sub">Abfahrt ${formatTime(step.departure)} · an ${formatTime(step.arrival)}${step.deadline ? ` · Frist ${formatDayTime(step.deadline)}` : ""}${step.estimatedTime ? " · Fahrzeit geschätzt" : ""}</span>
      ${step.late ? `<span class="sub warn">Frist wird nicht eingehalten</span>` : ""}`;
  } else if (step.type === "rest") {
    detail = `Ruhezeit-Vorschlag in ${esc(step.place)}`;
  } else {
    detail = `in ${esc(step.place)}`;
  }
  return `<li class="step ${step.type}${step.late ? " late" : ""}"><span class="chip">${STEP_LABELS[step.type]}</span>
    <div><b>${time}</b> <span class="dur">${duration}</span><div class="detail">${detail}</div></div></li>`;
}

// One line per leg: kind badge, line name, times, stops (with track when known).
function legHtml(leg) {
  const minutes = Math.round(minutesBetween(leg.start, leg.end));
  if (leg.kind === "walk") {
    const meters = leg.distance ? ` · ${Math.round(leg.distance)} m` : "";
    return `<li class="leg walk"><span class="leg-kind">${LEG_KINDS.walk.label}</span><span>${minutes} min${meters}${leg.to ? ` zu ${esc(leg.to)}` : ""}</span></li>`;
  }
  const track = value => value ? ` (Gl. ${esc(value)})` : "";
  return `<li class="leg ${leg.kind}"><span class="leg-kind">${esc(leg.name || LEG_KINDS[leg.kind].label)}</span>
    <span><b>${formatTime(leg.start)}</b> ${esc(leg.from)}${track(leg.fromTrack)}<br><b>${formatTime(leg.end)}</b> ${esc(leg.to)}${track(leg.toTrack)}
    <span class="leg-meta">${esc(LEG_KINDS[leg.kind].label)}${leg.headsign ? ` · Richtung ${esc(leg.headsign)}` : ""} · ${minutes} min</span></span></li>`;
}

function summaryHtml(totals) {
  return `<div class="tour-sum">
    <div><span>Fertig</span><b>${formatDayTime(totals.endTime)}</b></div>
    <div><span>Bleibt dir</span><b>${euro(totals.payout)}</b></div>
    <div><span>Pro Stunde*</span><b>${totals.perHour != null ? euro(totals.perHour) : "–"}</b></div>
  </div>
  <p class="tour-split">Gesamt ${formatDuration(totals.totalMin)} · Fahrt ${formatDuration(totals.driveMin)} · Bahn ${formatDuration(totals.transitMin)} · Warten ${formatDuration(totals.waitMin)}${totals.restMin ? ` · Ruhe ${formatDuration(totals.restMin)}` : ""}${totals.lateCount ? ` · <span class="warn">${totals.lateCount}× Frist verpasst</span>` : ""}<br>* ohne Ruhezeiten</p>`;
}

function sequenceHtml(sequence) {
  return `<ol class="sequence">${sequence.map((stop, index) => `<li><div>
    <span>${esc(stop.pickup.label)} → ${esc(stop.delivery.label)}${stop.order.abcTour ? ` → ${esc(stop.returnDelivery.label)}` : ""}</span>
    <span class="moves">
      <button class="btn small-btn" type="button" data-move="-1" data-index="${index}" aria-label="nach oben" ${index === 0 ? "disabled" : ""}>↑</button>
      <button class="btn small-btn" type="button" data-move="1" data-index="${index}" aria-label="nach unten" ${index === sequence.length - 1 ? "disabled" : ""}>↓</button>
    </span></div></li>`).join("")}</ol>`;
}

function daysOf(steps) {
  const days = [];
  for (const step of steps) if (!days.some(day => day.key === dayKey(step.start))) days.push({ key: dayKey(step.start), date: step.start });
  return days;
}

function renderDay() {
  const steps = lastPlan.steps.filter(step => dayKey(step.start) === selectedDay);
  $("dayChips").querySelectorAll("[data-day]").forEach(chip => chip.setAttribute("aria-selected", String(chip.dataset.day === selectedDay)));
  $("dayTimeline").innerHTML = steps.map(stepHtml).join("");
  showSteps(steps, $("mapLegend"));
}

function renderResult() {
  const box = $("tourResult");
  const hasSteps = lastPlan?.steps.length > 0;
  $("tourDays").hidden = !hasSteps;
  if (!lastPlan) { box.innerHTML = ""; return; }
  const problems = lastPlan.problems.map(text => `<p class="note">${esc(text)}</p>`).join("");
  box.innerHTML = hasSteps ? `${summaryHtml(lastPlan.totals)}${problems}` : problems;
  if (!hasSteps) return;
  const days = daysOf(lastPlan.steps);
  if (!days.some(day => day.key === selectedDay)) selectedDay = days[0].key;
  $("dayChips").innerHTML = days.map((day, index) => `<button class="day-chip" type="button" role="tab" data-day="${esc(day.key)}">Tag ${index + 1} · ${formatDay(day.date)}</button>`).join("");
  $("tourSequence").innerHTML = `<h3>Reihenfolge</h3>${sequenceHtml(lastPlan.sequence)}`;
  initMap($("tourMap"));
  renderDay();
}

// ---------- Inputs and planning ----------
function updateModeSummary() {
  const labels = selectedGroupLabels();
  $("modeSummary").textContent = labels.length ? labels.join(", ") : "keine ausgewählt";
}

function readInputs() {
  const settings = loadSettings();
  const tour = loadTour();
  tour.startAddress = readAddressFields("tourStart");
  tour.endAddress = readAddressFields("tourEnd");
  tour.startTime = $("tourTime").value;
  saveTour(tour);
  const start = isEmptyAddress(tour.startAddress) ? settings.homeAddress : tour.startAddress;
  const end = isEmptyAddress(tour.endAddress) ? start : tour.endAddress;
  return { tour, settings, startAddress: formatAddress(start), endAddress: formatAddress(end) };
}

function setTourStatus(text, warn = false) {
  const status = $("tourStatus");
  status.textContent = text;
  status.classList.toggle("warn", warn);
}

async function runPlanning(orderIds) {
  if (planning) return;
  const { settings, tour, startAddress, endAddress } = readInputs();
  if (!state.orders.length) { setTourStatus("Noch keine Aufträge – erst Screenshots einlesen.", true); return; }
  if (!startAddress) { setTourStatus("Bitte Startort eingeben (oder Heimatadresse in ⚙ hinterlegen).", true); return; }
  if (!tour.startTime) { setTourStatus("Bitte Startzeit wählen.", true); return; }
  planning = true;
  $("tourPlan").classList.add("busy");
  try {
    lastPlan = await planTour({
      orders: state.orders, startAddress, endAddress, startTime: new Date(tour.startTime), settings, orderIds,
      onProgress: text => setTourStatus(text),
    });
    tour.orderIds = lastPlan.sequence.map(stop => stop.order.id);
    saveTour(tour);
    setTourStatus("");
  } catch (error) {
    setTourStatus("Planung fehlgeschlagen – bitte nochmal versuchen.", true);
  } finally {
    planning = false;
    $("tourPlan").classList.remove("busy");
    renderResult();
  }
}

function renderAddressInputs() {
  const home = formatAddress(loadSettings().homeAddress);
  const tour = loadTour();
  renderCompactAddress($("tourStartFields"), "tourStart", tour.startAddress,
    { label: "Start", emptyText: home ? `Zuhause · ${home}` : "bitte eingeben (oder Heimatadresse in ⚙)", emptyIsWarning: !home });
  renderCompactAddress($("tourEndFields"), "tourEnd", tour.endAddress, { label: "Ziel", emptyText: "wie Start" });
}

export function initTourView() {
  const tour = loadTour();
  renderAddressInputs();
  $("tourTime").value = tour.startTime || toLocalInputValue(new Date());
  $("transitousLink").href = TRANSITOUS_SOURCES_URL;
  renderModeChips($("tourModes"));
  bindModeChips($("tourModes"), updateModeSummary);
  updateModeSummary();
  $("tourPlan").addEventListener("click", () => runPlanning(null));
  $("tourSequence").addEventListener("click", event => {
    const button = event.target.closest("[data-move]");
    if (!button || !lastPlan) return;
    const ids = lastPlan.sequence.map(stop => stop.order.id);
    const index = Number(button.dataset.index), target = index + Number(button.dataset.move);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    runPlanning(ids);
  });
  $("dayChips").addEventListener("click", event => {
    const chip = event.target.closest("[data-day]");
    if (!chip) return;
    selectedDay = chip.dataset.day;
    renderDay();
  });
}

// Called after the settings dialog was saved.
export function refreshTourInputs() {
  renderAddressInputs();
  renderModeChips($("tourModes"));
  updateModeSummary();
}

export function showTourHint() {
  const count = state.orders.length;
  setTourStatus(count ? `${count} ${count === 1 ? "Auftrag wird" : "Aufträge werden"} eingeplant.` : "Noch keine Aufträge.");
}
