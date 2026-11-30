@font-face { font-family: 'Manrope'; font-style: normal; font-display: swap; font-weight: 200 800;
  src: url(data:font/woff2;base64,__FONT_LATIN__) format('woff2-variations');
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC, U+2122, U+2212, U+2190-2193; }
@font-face { font-family: 'Manrope'; font-style: normal; font-display: swap; font-weight: 200 800;
  src: url(data:font/woff2;base64,__FONT_LATIN_EXT__) format('woff2-variations');
  unicode-range: U+0100-02AF, U+1E00-1EFF, U+20A0-20AB, U+20AD-20C0, U+2C60-2C7F, U+A720-A7FF; }
:root {
  --font: "Manrope", "Segoe UI", system-ui, sans-serif;
  --bg: #f4faf6; --surface: #ffffff; --ink: #1b2e24; --ink-soft: #5b7166; --line: #d5e5da;
  --primary: #2f9a68; --primary-ink: #ffffff; --accent: #f28a3c; --accent-bg: #fff0e3;
  --private: #8a968f; --focus: #f28a3c; --critical: #c8432b;
  --field-bg: #ffffff; --field-border: #9cc4ad; --field-border-hover: #2f9a68; --field-placeholder: #7d8f85; --focus-ring: #fde3cf;
  --radius-panel: 14px; --radius-row: 10px;
  color-scheme: light;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --bg: #1f3329; --surface: #2a4235; --ink: #f2f8f4; --ink-soft: #b8cfc1; --line: #3f5c4b;
    --primary: #7fd3a6; --primary-ink: #13301f; --accent: #ffb07a; --accent-bg: #4a3424;
    --private: #8ea598; --focus: #ffb07a; --critical: #ff8a73;
    --field-bg: #14241b; --field-border: #5f8a72; --field-border-hover: #7fd3a6; --field-placeholder: #9db3a6; --focus-ring: #5a3a22;
    color-scheme: dark;
  }
}
:root[data-theme="dark"] {
  --bg: #1f3329; --surface: #2a4235; --ink: #f2f8f4; --ink-soft: #b8cfc1; --line: #3f5c4b;
  --primary: #7fd3a6; --primary-ink: #13301f; --accent: #ffb07a; --accent-bg: #4a3424;
  --private: #8ea598; --focus: #ffb07a; --critical: #ff8a73;
  --field-bg: #14241b; --field-border: #5f8a72; --field-border-hover: #7fd3a6; --field-placeholder: #9db3a6; --focus-ring: #5a3a22;
  color-scheme: dark;
}
*, *::before, *::after { box-sizing: border-box; min-width: 0; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 15px/1.4 var(--font); overflow-x: clip; }
button, input { font: inherit; color: inherit; }
:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
.wrap { max-width: 560px; margin: 0 auto; padding: 12px 14px 20px; }

.top { display: flex; align-items: center; gap: 8px; }
.top h1 { font-size: 18px; font-weight: 800; margin: 0; flex: 1; line-height: 1.1; }
.btn { border: 1px solid var(--line); background: var(--surface); border-radius: var(--radius-row); padding: 6px 12px; font-weight: 600; cursor: pointer; min-height: 40px; display: inline-flex; align-items: center; gap: 6px; }
.btn.primary { background: var(--primary); color: var(--primary-ink); border-color: var(--primary); font-weight: 700; }
.btn.icon { width: 40px; justify-content: center; padding: 0; }
.btn.ghost { border-color: transparent; background: none; color: var(--ink-soft); font-size: 13px; min-height: 32px; padding: 4px 8px; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.status { font-size: 13px; color: var(--ink-soft); margin-top: 6px; font-weight: 600; }
.status:empty { display: none; }
.status.warn { color: var(--accent); }

.tabs { --tabs-visible: 5; --tab-gap: 4px; display: flex; gap: var(--tab-gap); overflow-x: auto; margin-top: 10px; padding: 6px 6px 0; background: var(--primary); border-radius: var(--radius-row) var(--radius-row) 0 0; scrollbar-width: none; }
.tabs::-webkit-scrollbar { display: none; }
.tabs[hidden] { display: none; }
.tab { flex: 0 0 calc((100% - (var(--tabs-visible) - 1) * var(--tab-gap)) / var(--tabs-visible)); border: 0; border-top: 3px solid transparent; background: none; color: var(--primary-ink); opacity: .8; padding: 4px 5px 6px; cursor: pointer; text-align: left; border-radius: 8px 8px 0 0; }
.tab b { display: block; font-size: 11px; font-weight: 700; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tab span { display: block; font-size: 11px; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }
.tab[aria-selected="true"] { opacity: 1; background: var(--surface); color: var(--ink); border-top-color: var(--accent); }
.tab[aria-selected="true"] span { font-weight: 800; color: var(--primary); }
.tabs:not([hidden]) + #panel .order { margin-top: 0; border-top: 0; border-radius: 0 0 var(--radius-panel) var(--radius-panel); }
.order { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius-panel); padding: 12px 14px; margin-top: 10px; }
.route { font-size: 18px; font-weight: 800; line-height: 1.2; }
.meta { font-size: 12px; color: var(--ink-soft); margin-top: 2px; }
.meta .tag { display: inline-block; border: 1px solid var(--accent); color: var(--accent); border-radius: 999px; padding: 0 6px; font-weight: 700; margin-left: 4px; }
.legs { margin: 8px 0 0; padding: 0; list-style: none; font-size: 13px; }
.legs li { display: grid; grid-template-columns: 20px minmax(0, 1fr); gap: 6px; align-items: baseline; padding: 2px 0; }
.legs .addr { display: block; font-size: 12px; color: var(--ink-soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pin { width: 18px; height: 18px; border-radius: 50%; display: inline-grid; place-items: center; font-size: 11px; font-weight: 800; }
.pin.a { background: var(--primary); color: var(--primary-ink); } .pin.b { background: var(--accent); color: #3b1d05; } .pin.c { background: var(--ink-soft); color: var(--surface); }

.fields { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 10px 0 6px; }
.fields.three { grid-template-columns: 1.2fr 1fr 1fr; gap: 8px; }
.hint { font-size: 12px; color: var(--accent); font-weight: 600; margin: -2px 0 6px; }
.field { display: flex; flex-direction: column; gap: 3px; font-size: 12px; font-weight: 700; }
input[type="text"] { border: 2px solid var(--field-border); background: var(--field-bg); color: var(--ink); border-radius: var(--radius-row);
  padding: 7px 10px; font-weight: 600; font-size: 16px; width: 100%; font-variant-numeric: tabular-nums; transition: border-color .15s, box-shadow .15s; }
input:hover { border-color: var(--field-border-hover); }
input:focus { outline: none; border-color: var(--focus); box-shadow: 0 0 0 4px var(--focus-ring); }
::placeholder { color: var(--field-placeholder); opacity: 1; }

.calc { width: 100%; border-collapse: collapse; font-size: 14px; }
.calc td { padding: 4px 0; border-bottom: 1px solid var(--line); vertical-align: top; }
.calc td + td { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; padding-left: 10px; width: 1%; }
.calc .head td { font-size: 11px; font-weight: 700; color: var(--ink-soft); border-bottom: 0; padding-bottom: 0; }
.calc .minus td + td { color: var(--critical); }
.calc .total td { border-bottom: 0; border-top: 2px solid var(--primary); padding-top: 6px; font-weight: 800; font-size: 16px; }
.calc .total td + td { color: var(--primary); font-size: 26px; line-height: 1; }
.calc.cols-2 .total td + td { font-size: 21px; }
.calc.cols-2 .total td:nth-child(2) { color: var(--ink-soft); }
.foot { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-top: 4px; font-size: 12px; color: var(--ink-soft); }
.foot b { color: var(--ink); font-variant-numeric: tabular-nums; }
.sumbar { position: fixed; left: 0; right: 0; bottom: 0; background: var(--primary); color: var(--primary-ink); border-top: 4px solid var(--accent); }
.sumbar-inner { max-width: 560px; margin: 0 auto; padding: 6px 14px calc(8px + env(safe-area-inset-bottom)); }
.sumbar-row { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
.sumbar-items { display: flex; flex-wrap: wrap; gap: 2px 12px; font-size: 12px; font-variant-numeric: tabular-nums; }
.sumbar-items span { white-space: nowrap; }
.sumbar small { font-size: 12px; opacity: .9; }
.sumbar b { font-size: 22px; font-weight: 800; font-variant-numeric: tabular-nums; white-space: nowrap; }
body.has-sum .wrap { padding-bottom: 100px; }
.empty { border: 2px dashed var(--line); border-radius: var(--radius-panel); padding: 24px 14px; text-align: center; color: var(--ink-soft); margin-top: 12px; font-size: 14px; }
dialog { border: 0; border-radius: 14px; padding: 18px; max-width: 380px; background: var(--surface); color: var(--ink); font-size: 14px; }
dialog::backdrop { background: rgba(10, 16, 24, .55); }
dialog ul { padding-left: 18px; margin: 0 0 12px; }
dialog .actions { display: flex; justify-content: flex-end; gap: 8px; }
/* PWA additions */
.wrap { padding-top: max(12px, env(safe-area-inset-top)); }
dialog h2 { font-size: 17px; margin: 0 0 10px; }
dialog .field { margin-bottom: 10px; }
dialog input[type="password"], dialog input[type="text"] { font-size: 15px; }
input[type="password"] { border: 2px solid var(--field-border); background: var(--field-bg); color: var(--ink); border-radius: var(--radius-row);
  padding: 7px 10px; font-weight: 600; width: 100%; }
.small { font-size: 12px; color: var(--ink-soft); margin: 0 0 10px; }
.usage { font-size: 13px; background: var(--accent-bg); border-left: 4px solid var(--accent); border-radius: 6px; padding: 8px 10px; margin-bottom: 12px; }
.usage b { font-variant-numeric: tabular-nums; }
dialog details { margin-bottom: 12px; font-size: 13px; }
dialog summary { font-weight: 700; cursor: pointer; margin-bottom: 6px; }
.btn.busy { opacity: .6; pointer-events: none; }
/* Views and tour planner */
.views { display: flex; gap: 4px; margin-top: 10px; background: var(--primary); border-radius: var(--radius-row); padding: 4px; }
.view-btn { flex: 1; border: 0; background: none; color: var(--primary-ink); font-weight: 700; padding: 6px; border-radius: 8px; cursor: pointer; min-height: 36px; opacity: .8; }
.view-btn[aria-selected="true"] { background: var(--surface); color: var(--ink); opacity: 1; box-shadow: inset 0 -3px 0 var(--accent); }
section[hidden] { display: none; }
.tour-form { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 10px; margin-top: 10px; align-items: end; }
.tour-form .field:first-child { grid-column: 1 / -1; }
input[type="datetime-local"], input[type="time"] { border: 2px solid var(--field-border); background: var(--field-bg); color: var(--ink); border-radius: var(--radius-row);
  padding: 6px 8px; font-weight: 600; font-size: 15px; width: 100%; font-family: inherit; }
input[type="datetime-local"]:focus, input[type="time"]:focus { outline: none; border-color: var(--focus); box-shadow: 0 0 0 4px var(--focus-ring); }
.tour-form .btn.primary { grid-column: 1 / -1; justify-content: center; }
#tourResult h3 { font-size: 14px; margin: 12px 0 4px; }
.tour-sum { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-top: 10px; background: var(--primary); color: var(--primary-ink);
  border-radius: var(--radius-row); border-bottom: 4px solid var(--accent); padding: 8px 10px; }
.tour-sum span { display: block; font-size: 11px; opacity: .9; }
.tour-sum b { font-size: 15px; font-variant-numeric: tabular-nums; }
.tour-split { font-size: 12px; color: var(--ink-soft); margin: 6px 0 0; }
.warn { color: var(--accent); font-weight: 700; }
.note { background: var(--accent-bg); border-left: 4px solid var(--accent); border-radius: 6px; padding: 6px 10px; font-size: 12px; margin: 6px 0 0; }
.sequence { margin: 0; padding-left: 20px; font-size: 13px; }
.sequence li { padding: 3px 0; }
.sequence li > div { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.moves { display: inline-flex; gap: 4px; flex: none; }
.small-btn { min-height: 30px; min-width: 34px; padding: 0 8px; justify-content: center; }
.timeline { list-style: none; margin: 0; padding: 0; font-size: 13px; }
.step { display: grid; grid-template-columns: 52px minmax(0, 1fr); gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--line); }
.step .chip { font-size: 11px; font-weight: 700; text-align: center; border-radius: 999px; padding: 2px 0; align-self: start; }
.step.transit .chip { background: var(--line); color: var(--ink); }
.step.drive .chip { background: var(--primary); color: var(--primary-ink); }
.step.wait .chip { background: var(--private-bg); color: var(--private); border: 1px solid var(--private); }
.step.rest .chip { background: var(--accent); color: #3b1d05; }
.step.late .chip { background: var(--critical); color: #fff; }
.step .dur { color: var(--ink-soft); font-size: 12px; }
.step .detail { margin-top: 1px; }
.step .sub { display: block; font-size: 12px; color: var(--ink-soft); }
.step .sub.warn { color: var(--accent); }
.step a.sub { color: var(--primary); }
.attribution { margin-top: 14px; }
.attribution a { color: var(--ink-soft); }
.settings-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 10px; }
body.tour-mode .sumbar { display: none; }
body.tour-mode .wrap { padding-bottom: 24px; }
.btn:disabled { opacity: .4; cursor: default; }
/* Address fields, transport chips, days, map, legs */
fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
legend { font-size: 13px; font-weight: 800; padding: 0; margin-bottom: 2px; }
legend small { font-weight: 500; color: var(--ink-soft); }
/* Row 1: street (wide) + number (narrow); row 2: postcode (narrow) + city (wide) */
.address-grid { display: grid; grid-template-columns: 96px minmax(0, 1fr) 72px; gap: 6px 8px;
  grid-template-areas: "street street number" "zip city city"; }
.address-grid .street { grid-area: street; } .address-grid .number { grid-area: number; }
.address-grid .zip { grid-area: zip; } .address-grid .city { grid-area: city; }
.address-grid .field { font-size: 11px; font-weight: 700; }
.tour-form { grid-template-columns: 1fr; }
.tour-form > * { grid-column: 1 / -1; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.chip-toggle { border: 2px solid var(--field-border); background: var(--field-bg); color: var(--ink-soft); border-radius: 999px; padding: 4px 10px; font-size: 13px; font-weight: 700; cursor: pointer; min-height: 32px; }
.chip-toggle[aria-pressed="true"] { background: var(--primary); border-color: var(--primary); color: var(--primary-ink); }
details.modes summary { font-size: 13px; font-weight: 700; cursor: pointer; }
details.modes summary span { font-weight: 500; color: var(--ink-soft); }
.day-chips { display: flex; gap: 6px; overflow-x: auto; margin-top: 12px; scrollbar-width: none; }
.day-chip { flex: none; border: 2px solid var(--line); background: var(--surface); border-radius: 999px; padding: 4px 12px; font-weight: 700; font-size: 13px; cursor: pointer; }
.day-chip[aria-selected="true"] { background: var(--ink); color: var(--bg); border-color: var(--ink); }
.map-wrap { margin-top: 8px; border: 1px solid var(--line); border-radius: var(--radius-row); overflow: hidden; background: var(--surface); }
#tourMap { height: 34vh; min-height: 200px; }
.map-legend { display: flex; flex-wrap: wrap; gap: 4px 12px; padding: 6px 10px; font-size: 11px; color: var(--ink-soft); border-top: 1px solid var(--line); }
.map-legend span { display: inline-flex; align-items: center; gap: 4px; }
.map-pin { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; font: 800 12px var(--font); border: 2px solid #fff; box-shadow: 0 1px 3px rgba(0,0,0,.35); }
.map-pin.pickup { background: #2f9a68; color: #fff; } .map-pin.delivery { background: #f28a3c; color: #3b1d05; } .map-pin.rest { background: #1b2e24; color: #fff; }
.legs-list { list-style: none; margin: 4px 0 2px; padding: 0 0 0 8px; border-left: 2px solid var(--line); }
.leg { display: grid; grid-template-columns: 74px minmax(0, 1fr); gap: 6px; padding: 3px 0; font-size: 12px; }
.leg-kind { font-weight: 800; font-size: 11px; border-radius: 6px; padding: 1px 4px; text-align: center; align-self: start; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.leg.walk .leg-kind { background: var(--private-bg); color: var(--private); }
.leg.long .leg-kind { background: #c8621a; color: #fff; }
.leg.regional .leg-kind { background: #f28a3c; color: #3b1d05; }
.leg.urban .leg-kind { background: var(--accent-bg); color: var(--ink); border: 1px dashed #f28a3c; }
.leg.bus .leg-kind { background: #7a4415; color: #fff; }
.leg.other .leg-kind { background: var(--line); color: var(--ink); }
.leg-meta { display: block; color: var(--ink-soft); font-size: 11px; }
.leg.walk { color: var(--ink-soft); }
dialog { max-height: 88vh; overflow-y: auto; }
/* Compact tour inputs */
.tour-form { gap: 6px; }
details.addr { border: 2px solid var(--field-border); background: var(--field-bg); border-radius: var(--radius-row); }
details.addr[open] { border-color: var(--focus); box-shadow: 0 0 0 4px var(--focus-ring); }
details.addr summary { display: flex; align-items: center; gap: 8px; padding: 7px 10px; cursor: pointer; list-style: none; min-height: 42px; }
details.addr summary::-webkit-details-marker { display: none; }
details.addr > div { padding: 0 10px 10px; }
.addr-label { flex: none; width: 40px; font-size: 12px; font-weight: 800; color: var(--ink-soft); }
.addr-text { flex: 1; font-weight: 600; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.addr-text.muted { color: var(--field-placeholder); }
.addr-text.warn { color: var(--accent); }
.addr-edit { flex: none; font-size: 12px; font-weight: 700; color: var(--primary); }
details.addr[open] .addr-edit { visibility: hidden; }
.time-row { display: flex; align-items: center; gap: 8px; border: 2px solid var(--field-border); background: var(--field-bg); border-radius: var(--radius-row); padding: 2px 4px 2px 10px; }
.time-row input[type="datetime-local"] { border: 0; background: transparent; padding: 6px 4px; box-shadow: none; flex: 1; }
details.modes summary { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 2px 0; }
