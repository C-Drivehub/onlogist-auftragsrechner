// Rendering: tabs, order panel, sum bar, settings content.
import { COMMISSION_RATE, INSURANCE_BASE_FEE, INSURANCE_RATE_PER_KM, INSURANCE_MAX_PREMIUM, INSURANCE_TAX_RATE, TRANSPORTER_TIME_FACTOR } from "./config.js";
import { calculate, deductions } from "./calculation.js";
import { euro, number, escapeHtml as esc, decimalText, formatWhen, formatDuration, townOf, roundCents } from "./format.js";
import { state } from "./orders.js";

const $ = id => document.getElementById(id);
const PERCENT = 100;
const USD_CENTS = 100;

function calcHtml(c) {
  const columns = [deductions(c.listPrice ?? 0, c.legs.kms)];
  if (c.customPrice != null) columns.push(deductions(c.customPrice, c.legs.kms));
  const cells = pick => columns.map(col => `<td>${pick(col)}</td>`).join("");
  return `<table class="calc cols-${columns.length}">
    <tr class="head"><td></td><td>Liste</td>${columns.length > 1 ? "<td>Eigen</td>" : ""}</tr>
    <tr><td>Preis</td>${cells(col => euro(col.price))}</tr>
    <tr class="minus"><td>Provision ${number(COMMISSION_RATE * PERCENT)} %</td>${cells(col => "− " + euro(col.commission))}</tr>
    <tr class="minus"><td>Versicherung inkl. St.${c.legs.kms.length > 1 ? " (2×)" : ""}</td>${cells(col => "− " + euro(col.insuranceTotal))}</tr>
    <tr class="total"><td>Bleibt dir</td>${cells(col => euro(col.payout))}</tr>
  </table>`;
}

function footHtml(c) {
  const share = c.price ? number((c.price - c.payout) / c.price * PERCENT) : "–";
  return `<span>Pro km <b>${c.perKm != null ? euro(c.perKm) : "–"}</b> · Abzüge <b>${share} %</b></span>`;
}

function kmField(key, label, placeholder, value) {
  return `<label class="field">${label}
    <input type="text" inputmode="decimal" data-in="${key}" placeholder="${esc(decimalText(placeholder))}" value="${esc(decimalText(value))}"></label>`;
}

function panelHtml(order) {
  const c = calculate(order);
  const tag = order.abcTour ? `<span class="tag">A-B-C</span>` : "";
  const time = c.minutes ? `${c.minutesFromRoute ? "" : "ca. "}${formatDuration(c.minutes)}` : "";
  const facts = [`#${esc(order.id)}`, esc(order.vehicleType || "?"), `${number(c.drivenKm)} km`, time].filter(Boolean).join(" · ");
  const route = `${esc(townOf(order.start))} → ${esc(townOf(order.destination))}${order.abcTour ? ` → ${order.returnDestination ? esc(townOf(order.returnDestination)) : "?"}` : ""}`;
  const returnLeg = order.abcTour ? `<li><span class="pin c">C</span><span>Rücktour${order.returnPickupEarliest ? ` ab ${formatWhen(order.returnPickupEarliest)}` : ""} · bis ${formatWhen(order.returnArrivalLatest)}<span class="addr">${order.returnDestination ? esc(order.returnDestination) : "Ziel der Rücktour unbekannt"}</span></span></li>` : "";
  const kmFields = order.abcTour
    ? kmField("drivenKmOut", "km Hin", c.legs.defaults[0], order.drivenKmOut) + kmField("drivenKmBack", "km Rück", c.legs.defaults[1], order.drivenKmBack)
    : kmField("drivenKm", "Gefahrene km", order.onlogistKm, order.drivenKm);
  return `<article class="order" data-id="${esc(order.id)}">
    <div class="route">${route}</div>
    <div class="meta">${facts}${tag}</div>
    <ul class="legs">
      <li><span class="pin a">A</span><span>Abholung ab ${formatWhen(order.pickupEarliest)}<span class="addr">${esc(order.start)}</span></span></li>
      <li><span class="pin b">B</span><span>Ankunft bis ${formatWhen(order.arrivalLatest)}<span class="addr">${esc(order.destination)}</span></span></li>
      ${returnLeg}
    </ul>
    <div class="fields${order.abcTour ? " three" : ""}">
      <label class="field">${order.abcTour ? "Preis (€)" : "Eigener Preis (€)"}
        <input type="text" inputmode="decimal" data-in="customPrice" placeholder="${c.listPrice != null ? esc(decimalText(c.listPrice.toFixed(2))) : "Preis"}" value="${esc(decimalText(order.customPrice))}"></label>
      ${kmFields}
    </div>
    <div class="hint"${c.legs.splitEstimated ? "" : " hidden"}>km-Aufteilung 50/50 geschätzt – Detailansicht (Hin-/Rücktour) teilen oder km eintragen.</div>
    <div data-out="calc">${calcHtml(c)}</div>
    <div class="foot"><span data-out="foot">${footHtml(c)}</span><button class="btn ghost" type="button" data-remove>Entfernen</button></div>
  </article>`;
}

function tabsHtml() {
  return state.orders.map(order => {
    const from = esc(townOf(order.start)), to = esc(townOf(order.destination));
    return `<button class="tab" role="tab" type="button" data-tab="${esc(order.id)}" title="${from} → ${to}" aria-selected="${order.id === state.activeId}">
      <b>${from}</b><b>→ ${to}</b><span data-tab-sum>${euro(calculate(order).payout)}</span></button>`;
  }).join("");
}

export function renderSum() {
  const bar = $("sumbar");
  const count = state.orders.length;
  bar.hidden = count === 0;
  document.body.classList.toggle("has-sum", count > 0);
  if (!count) return;
  const results = state.orders.map(calculate);
  const total = key => results.reduce((sum, result) => sum + (result[key] ?? 0), 0);
  const allTimesKnown = results.every(result => result.minutes);
  const items = [
    `Provision − ${euro(roundCents(total("commission")))}`,
    `Versicherung − ${euro(roundCents(total("insuranceTotal")))}`,
    `${number(total("drivenKm"))} km`,
    `Fahrzeit ${allTimesKnown ? "" : "mind. "}${formatDuration(total("minutes"))}`,
  ];
  $("sumItems").innerHTML = items.map(text => `<span>${esc(text)}</span>`).join("");
  $("sumLabel").textContent = `Summe ${count} ${count === 1 ? "Fahrt" : "Fahrten"} · bleibt dir`;
  $("sumValue").textContent = euro(roundCents(total("payout")));
}

export function render() {
  if (!state.orders.some(order => order.id === state.activeId)) state.activeId = state.orders[0]?.id ?? null;
  const tabs = $("tabs");
  tabs.hidden = state.orders.length < 2;
  tabs.innerHTML = state.orders.length > 1 ? tabsHtml() : "";
  const active = state.orders.find(order => order.id === state.activeId);
  $("panel").innerHTML = active ? panelHtml(active)
    : `<div class="empty">Noch keine Aufträge.<br>Screenshot in der Onlogist-App teilen → „Auftragsrechner“, oder oben „+ Screenshots“.</div>`;
  renderSum();
  tabs.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

// Refreshes numbers after an input without re-rendering (keeps keyboard focus).
export function updatePanel(card, order) {
  const c = calculate(order);
  card.querySelector('[data-out="calc"]').innerHTML = calcHtml(c);
  card.querySelector('[data-out="foot"]').innerHTML = footHtml(c);
  card.querySelector(".hint").hidden = !c.legs.splitEstimated;
  const tabSum = $("tabs").querySelector(`[data-tab="${CSS.escape(order.id)}"] [data-tab-sum]`);
  if (tabSum) tabSum.textContent = euro(c.payout);
  renderSum();
}

export function setStatus(text, warn = false) {
  const status = $("status");
  status.textContent = text;
  status.classList.toggle("warn", warn);
}

export function renderRules() {
  $("rules").innerHTML = [
    `Provision: ${number(COMMISSION_RATE * PERCENT)} % vom Preis (eigener Preis, sonst Listenpreis). „Ihr Vorschlag“ aus dem Screenshot wird als eigener Preis übernommen.`,
    `Versicherung (Basistarif): ${euro(INSURANCE_BASE_FEE)} je Fahrt + ${INSURANCE_RATE_PER_KM.toLocaleString("de-DE")} € je gefahrenem km, höchstens ${euro(INSURANCE_MAX_PREMIUM)}; darauf ${number(INSURANCE_TAX_RATE * PERCENT)} % Versicherungssteuer.`,
    `A-B-C-Touren werden zu zwei Einzelaufträgen: Versicherung je Teilstrecke. km je Teilstrecke aus der Detailansicht („492 km / 511 km“), sonst 50/50 geschätzt.`,
    `Fahrzeit: Route über OpenStreetMap (OSRM) plus Aufschlag aus den Einstellungen; falls nicht erreichbar, Schätzung von Claude („ca.“). Transporter +${Math.round((TRANSPORTER_TIME_FACTOR - 1) * PERCENT)} %.`,
    `Tour planen: probiert alle Reihenfolgen der Aufträge, verbindet sie per Bahn (Transitous), beachtet Abholzeiten, Fristen, Puffer und Ruhezeit und wählt die, mit der du am frühesten fertig bist. Mit ↑/↓ umsortieren.`,
    `Wechsel zwischen Fahrten per Tab oder Wischen nach links/rechts.`,
  ].map(text => `<li>${esc(text)}</li>`).join("");
}

export function renderUsage(usage) {
  const cents = (usage.costUsd * USD_CENTS).toLocaleString("de-DE", { maximumFractionDigits: 2 });
  $("usage").innerHTML = `Bisher <b>${usage.screenshots}</b> Screenshots ausgelesen · Kosten ca. <b>${cents} US-Cent</b>`;
}
