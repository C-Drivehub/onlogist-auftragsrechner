// Toggle chips for the selectable public transport groups (saved immediately in the settings).
import { TRANSIT_MODE_GROUPS } from "./config.js";
import { escapeHtml as esc } from "./format.js";
import { loadSettings, saveSettings } from "./storage.js";

export function renderModeChips(container) {
  const settings = loadSettings();
  container.innerHTML = TRANSIT_MODE_GROUPS.map(group => `<button type="button" class="chip-toggle" data-group="${esc(group.key)}"
    aria-pressed="${!!settings.transitGroups[group.key]}">${esc(group.label)}</button>`).join("");
}

export function bindModeChips(container, onChange) {
  container.addEventListener("click", event => {
    const chip = event.target.closest("[data-group]");
    if (!chip) return;
    const settings = loadSettings();
    settings.transitGroups[chip.dataset.group] = !settings.transitGroups[chip.dataset.group];
    saveSettings(settings);
    chip.setAttribute("aria-pressed", String(settings.transitGroups[chip.dataset.group]));
    onChange?.();
  });
}

export function selectedGroupLabels() {
  const settings = loadSettings();
  return TRANSIT_MODE_GROUPS.filter(group => settings.transitGroups[group.key]).map(group => group.label);
}
