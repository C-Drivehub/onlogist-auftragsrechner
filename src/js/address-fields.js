// Structured address input: street, house number, postcode, city.
import { escapeHtml as esc } from "./format.js";

const EMPTY_ADDRESS = { street: "", number: "", zip: "", city: "" };
const ADDRESS_PATTERN = /^\s*(.*?)\s+(\d+\s*[a-zA-Z]?(?:\s*-\s*\d+)?)\s*,\s*(\d{5})\s+(.+?)\s*$/;

// Accepts a stored object or an older plain string like "Reichenhainer Straße 8, 09126 Chemnitz".
export function toAddress(value) {
  if (!value) return { ...EMPTY_ADDRESS };
  if (typeof value === "object") return { ...EMPTY_ADDRESS, ...value };
  const match = ADDRESS_PATTERN.exec(value);
  return match ? { street: match[1], number: match[2], zip: match[3], city: match[4] } : { ...EMPTY_ADDRESS, street: value };
}

export const isEmptyAddress = address => !Object.values(toAddress(address)).some(part => String(part).trim());

export function formatAddress(value) {
  const address = toAddress(value);
  const streetPart = [address.street, address.number].filter(Boolean).join(" ").trim();
  const cityPart = [address.zip, address.city].filter(Boolean).join(" ").trim();
  return [streetPart, cityPart].filter(Boolean).join(", ");
}

// Renders the four fields into container; ids are prefix + Street/Number/Zip/City.
export function renderAddressFields(container, prefix, value, placeholders = {}) {
  const address = toAddress(value);
  container.innerHTML = `
    <div class="address-grid">
      <label class="field street">Straße<input type="text" id="${prefix}Street" autocomplete="address-line1" value="${esc(address.street)}" placeholder="${esc(placeholders.street ?? "")}"></label>
      <label class="field number">Nr.<input type="text" id="${prefix}Number" value="${esc(address.number)}" placeholder="${esc(placeholders.number ?? "")}"></label>
      <label class="field zip">PLZ<input type="text" id="${prefix}Zip" inputmode="numeric" autocomplete="postal-code" maxlength="5" value="${esc(address.zip)}" placeholder="${esc(placeholders.zip ?? "")}"></label>
      <label class="field city">Stadt<input type="text" id="${prefix}City" autocomplete="address-level2" value="${esc(address.city)}" placeholder="${esc(placeholders.city ?? "")}"></label>
    </div>`;
}

export function readAddressFields(prefix) {
  const read = suffix => document.getElementById(prefix + suffix)?.value.trim() ?? "";
  return { street: read("Street"), number: read("Number"), zip: read("Zip"), city: read("City") };
}

// Compact variant: one summary line ("Start: …  ändern") that expands to the four fields.
export function renderCompactAddress(container, prefix, value, { label, emptyText, emptyIsWarning = false, placeholders = {} }) {
  container.innerHTML = `<details class="addr">
    <summary><span class="addr-label">${esc(label)}</span><span class="addr-text" id="${prefix}Summary"></span><span class="addr-edit">ändern</span></summary>
    <div id="${prefix}Fields"></div></details>`;
  renderAddressFields(container.querySelector(`#${prefix}Fields`), prefix, value, placeholders);
  const update = () => {
    const text = formatAddress(readAddressFields(prefix));
    const summary = container.querySelector(`#${prefix}Summary`);
    summary.textContent = text || emptyText;
    summary.classList.toggle("warn", !text && emptyIsWarning);
    summary.classList.toggle("muted", !text && !emptyIsWarning);
  };
  container.addEventListener("input", update);
  update();
}
