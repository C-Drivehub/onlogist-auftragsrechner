// Tour view: inputs, planning, timeline and manual re-ordering.
import { TRANSITOUS_SOURCES_URL } from "./config.js";
import { euro, escapeHtml as esc, formatDuration } from "./format.js";
import { loadSettings, loadTour, saveTour } from "./storage.js";
import { planTour } from "./planner.js";
import { bahnSearchUrl } from "./transit.js";
import { state } from "./orders.js";

const $ = id => document.getElementById(id);
const MS_PER_MINUTE = 60_000;
const STEP_LABELS = { transit: "Bahn", drive: "Fahrt", wait: "Warten", rest: "Ruhe" };
const weekdayFormat = new Intl.DateTimeFormat("de-DE", { weekday: "short" });
const timeFormat = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" });

let lastPlan = null;
let planning = false;

const formatTime = date => timeFormat.format(date);
const formatDayTime = date => `${weekdayFormat.format(date)} ${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}. ${formatTime(date)}`;
const minutesBetween = (a, b) => (b - a) / MS_PER_MINUTE;

function toLocalInputValue(date) {
  const pad = value => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function stepHtml(step, lastShownDay) {
  const label = STEP_LABELS[step.type];
  const showDay = step.start.toDateString() !== lastShownDay;
  const time = `${showDay ? formatDayTime(step.start) : formatTime(step.start)} – ${formatTime(step.end)}`;
  const duration = formatDuration(minutesBetween(step.start, step.end));
  let detail = "";
  if (step.type === "transit") {
    const connection = step.connection;
    const lines = connection.legs.map(leg => esc(leg.name)).join(" → ");
    const fromName = connection.legs[0]?.from || step.from.address;
    const toName = connection.legs.at(-1)?.to || step.to.address;
    detail = `${esc(step.from.label)} → ${esc(step.to.label)}${lines ? `<span class="sub">${lines}${connection.transfers != null ? ` · ${connection.transfers}× umsteigen` : ""}</span>` : ""}
      ${connection.estimated ? `<span class="sub warn">geschätzt</span>` : ""}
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
  return `<li class="step ${step.type}${step.late ? " late" : ""}"><span class="chip">${label}</span>
    <div><b>${time}</b> <span class="dur">${duration}</span><div class="detail">${detail}</div></div></li>`;
}

function summaryHtml(totals) {
  return `<div class="tour-sum">
    <div><span>Fertig</span><b>${formatDayTime(totals.endTime)}</b></div>
    <div><span>Bleibt dir</span><b>${euro(totals.payout)}</b></div>
    <div><span>Pro Stunde</span><b>${totals.perHour != null ? euro(totals.perHour) : "–"}</b></div>
  </div>
  <p class="tour-split">Gesamt ${formatDuration(totals.totalMin)} · Fahrt ${formatDuration(totals.driveMin)} · Bahn ${formatDuration(totals.transitMin)} · Warten ${formatDuration(totals.waitMin)}${totals.restMin ? ` · Ruhe ${formatDuration(totals.restMin)}` : ""}${totals.lateCount ? ` · <span class="warn">${totals.lateCount}× Frist verpasst</span>` : ""}</p>`;
}

function sequenceHtml(sequence) {
  return `<ol class="sequence">${sequence.map((stop, index) => `<li><div>
    <span>${esc(stop.pickup.label)} → ${esc(stop.delivery.label)}${stop.order.abcTour ? ` → ${esc(stop.returnDelivery.label)}` : ""}</span>
    <span class="moves">
      <button class="btn small-btn" type="button" data-move="-1" data-index="${index}" aria-label="nach oben" ${index === 0 ? "disabled" : ""}>↑</button>
      <button class="btn small-btn" type="button" data-move="1" data-index="${index}" aria-label="nach unten" ${index === sequence.length - 1 ? "disabled" : ""}>↓</button>
    </span></div></li>`).join("")}</ol>`;
}

function renderResult() {
  const box = $("tourResult");
  if (!lastPlan) { box.innerHTML = ""; return; }
  const problems = lastPlan.problems.map(text => `<p class="note">${esc(text)}</p>`).join("");
  if (!lastPlan.steps.length) { box.innerHTML = problems; return; }
  let lastShownDay = null;
  const steps = lastPlan.steps.map(step => { const html = stepHtml(step, lastShownDay); lastShownDay = step.start.toDateString(); return html; }).join("");
  box.innerHTML = `${summaryHtml(lastPlan.totals)}${problems}
    <h3>Reihenfolge</h3>${sequenceHtml(lastPlan.sequence)}
    <h3>Ablauf</h3><ol class="timeline">${steps}</ol>`;
}

function readInputs() {
  const settings = loadSettings();
  const tour = loadTour();
  tour.startAddress = $("tourStart").value.trim();
  tour.endAddress = $("tourEnd").value.trim();
  tour.startTime = $("tourTime").value;
  saveTour(tour);
  return { settings, tour, startAddress: tour.startAddress || settings.homeAddress, endAddress: tour.endAddress || tour.startAddress || settings.homeAddress };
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

function setTourStatus(text, warn = false) {
  const status = $("tourStatus");
  status.textContent = text;
  status.classList.toggle("warn", warn);
}

export function initTourView() {
  const settings = loadSettings();
  const tour = loadTour();
  $("tourStart").value = tour.startAddress;
  $("tourStart").placeholder = settings.homeAddress || "Adresse oder Ort";
  $("tourEnd").value = tour.endAddress;
  $("tourTime").value = tour.startTime || toLocalInputValue(new Date());
  $("transitousLink").href = TRANSITOUS_SOURCES_URL;
  $("tourPlan").addEventListener("click", () => runPlanning(null));
  $("tourResult").addEventListener("click", event => {
    const button = event.target.closest("[data-move]");
    if (!button || !lastPlan) return;
    const ids = lastPlan.sequence.map(stop => stop.order.id);
    const index = Number(button.dataset.index), target = index + Number(button.dataset.move);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    runPlanning(ids);
  });
}

export function refreshTourPlaceholder() {
  $("tourStart").placeholder = loadSettings().homeAddress || "Adresse oder Ort";
}

export const showTourHint = () => setTourStatus(state.orders.length ? `${state.orders.length} Aufträge werden eingeplant.` : "Noch keine Aufträge.");
