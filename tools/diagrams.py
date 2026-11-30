#!/usr/bin/env python3
"""Generates diagrams 07 (data model) and 08 (module dependencies) from the code,
renders all Mermaid sources to SVG with embedded Manrope font and writes docs/diagrams/index.html.
Exits with an error if a diagram fails to render."""
import base64
import html
import json
import re
import shutil
import subprocess
import sys
import tempfile
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JS_DIR = ROOT / "src" / "js"
DIAGRAM_DIR = ROOT / "docs" / "diagrams"
SRC_DIR = DIAGRAM_DIR / "src"
SVG_DIR = DIAGRAM_DIR / "svg"
MMDC = ROOT / "node_modules" / ".bin" / "mmdc"
FONT_FILE = ROOT / "node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2"
CHROME_PATH = shutil.which("google-chrome") or shutil.which("chromium") or ""
GENERATED = {"07-data-model.mmd", "08-module-dependencies.mmd"}
SHARED_MODULES = ("config.js", "format.js")   # imported almost everywhere; omitted from the layer graph (see matrix)

LAYERS = {
    "UI": ["main.js", "ui.js", "tour-view.js", "tour-map.js", "address-fields.js", "mode-chips.js"],
    "Domain": ["orders.js", "calculation.js", "planner.js"],
    "Services": ["extraction.js", "routing.js", "transit.js", "share-inbox.js"],
    "Infrastructure": ["storage.js"],
}

# Relations not visible from field names alone (maintained by hand).
RELATIONS = [
    ("STATE", "||--o{", "ORDER", "orders[]"),
    ("STATE", "||--o|", "ORDER", "activeId"),
    ("GEOCACHE", "||--o{", "ORDER", "address lookup"),
    ("TOUR", "||--o{", "ORDER", "orderIds (sequence)"),
    ("SETTINGS", "||--o{", "TOUR", "rest period, buffers, transport groups"),
]

THEME = {
    "theme": "base",
    "themeVariables": {
        "fontFamily": "Manrope, Segoe UI, sans-serif", "fontSize": "15px",
        "primaryColor": "#ffffff", "primaryBorderColor": "#2f9a68", "primaryTextColor": "#1b2e24",
        "secondaryColor": "#eef6f1", "tertiaryColor": "#f7fbf8", "lineColor": "#5b7166",
        "clusterBkg": "#f4faf6", "clusterBorder": "#bcd2c3",
        "actorBkg": "#2f9a68", "actorTextColor": "#ffffff", "actorBorder": "#1d6b47",
        "noteBkgColor": "#fff0e3", "noteBorderColor": "#f28a3c",
    },
    "flowchart": {"htmlLabels": False, "curve": "basis"},
}


# ---------- 07 data model ----------
def object_keys(source: str, start_pattern: str) -> list[str]:
    """Returns the property names of the object literal that follows start_pattern."""
    match = re.search(start_pattern, source)
    if not match:
        return []
    depth, index = 0, source.index("{", match.end() - 1)
    begin = index
    while True:
        char = source[index]
        depth += char == "{"
        depth -= char == "}"
        index += 1
        if depth == 0:
            break
    body = source[begin + 1:index - 1]
    body = re.sub(r"\{[^{}]*\}", "", body)   # drop nested literals
    keyed = re.findall(r"(?:^|[,\n])\s*([A-Za-z_]\w*)\s*:", body)
    shorthand = re.findall(r"(?:^|[,\n])\s*([A-Za-z_]\w*)\s*(?=,|\n|$)", body)
    return list(dict.fromkeys(keyed + shorthand))


def field_type(name: str) -> str:
    """Rough type from the naming convention used in the code."""
    if re.search(r"(Km|Minutes|Price|Tokens|Usd|Min|Pct)(Out|Back|Return)?$|^(screenshots|lat|lon)$", name) or name in {"legKm"}:
        return "number"
    if name in {"orderIds", "transitGroups"}:
        return "map" if name == "transitGroups" else "array"
    if name in {"startAddress", "endAddress", "homeAddress"}:
        return "address"
    if name in {"orderIds"}:
        return "array"
    if name in {"abcTour"}:
        return "boolean"
    if name == "orders":
        return "array"
    return "string"


def build_data_model() -> str:
    extraction = (JS_DIR / "extraction.js").read_text()
    orders = (JS_DIR / "orders.js").read_text()
    storage = (JS_DIR / "storage.js").read_text()
    order_fields = object_keys(extraction, r"function normalizeOrder\(raw\)[\s\S]*?return\s*\{")
    order_fields += object_keys(orders, r"const USER_FIELDS\s*=\s*\{")
    order_fields += re.findall(r"(route\w+):\s*null", orders)
    documents = {m[0]: [f.strip() for f in m[1].split(",")] for m in re.findall(r"// (\w+) document: \{ ([^}]*) \}", storage)}
    lines = ["---", 'title: "07 Data model (generated from code)"', "---", "erDiagram"]
    lines.append("  STATE {")
    for field in [f.split(":")[0] for f in documents.get("state", [])]:
        lines.append(f"    {field_type(field)} {field}")
    lines.append("  }")
    lines.append("  ORDER {")
    for field in dict.fromkeys(order_fields):
        lines.append(f"    {field_type(field)} {field}")
    lines.append("  }")
    for name in [n for n in documents if n != "state"]:
        lines.append(f"  {name.upper()} {{")
        for field in documents.get(name, []):
            clean = re.sub(r"[^\w]", "", field.split(":")[0]) or "entry"
            lines.append(f"    {field_type(clean)} {clean}")
        lines.append("  }")
    lines.append("  APIKEY {\n    string value\n  }")
    for left, card, right, label in RELATIONS:
        lines.append(f'  {left} {card} {right} : "{label}"')
    return "\n".join(lines) + "\n"


# ---------- 08 module dependencies ----------
def module_imports() -> dict[str, Counter]:
    deps: dict[str, Counter] = defaultdict(Counter)
    for path in sorted(JS_DIR.glob("*.js")):
        for names, target in re.findall(r"import\s*\{([^}]*)\}\s*from\s*\"\./([\w-]+\.js)\"", path.read_text()):
            deps[path.name][target] += len([n for n in names.split(",") if n.strip()])
    return deps


def layer_of(module: str) -> str:
    return next(layer for layer, modules in LAYERS.items() if module in modules)


def build_dependencies(deps: dict[str, Counter]) -> str:
    edges: Counter = Counter()
    for source, targets in deps.items():
        for target, count in targets.items():
            if source in SHARED_MODULES or target in SHARED_MODULES:
                continue
            edges[(source, target)] += count
    lines = ["---", 'title: "08 Module dependencies by layer (generated from code)"', "---", "flowchart TB"]
    for layer, modules in LAYERS.items():
        lines.append(f'  subgraph {layer}["{layer}"]')
        for module in modules:
            lines.append(f'    {module.replace(".js", "").replace("-", "_")}["{module}"]')
        lines.append("  end")
    for (source, target), count in sorted(edges.items()):
        lines.append(f'  {source.replace(".js", "").replace("-", "_")} -- "{count}" --> {target.replace(".js", "").replace("-", "_")}')
    lines.append('  note["config.js (constants) and format.js (helpers) are used by most modules and omitted – see matrix"]:::note')
    lines.append("  classDef note fill:#fff0e3,stroke:#f28a3c")
    return "\n".join(lines) + "\n"


def dependency_matrix(deps: dict[str, Counter]) -> str:
    modules = sorted(p.name for p in JS_DIR.glob("*.js"))
    head = "".join(f"<th>{html.escape(m.replace('.js', ''))}</th>" for m in modules)
    rows = []
    for source in modules:
        cells = "".join(f"<td>{deps[source][target] or ''}</td>" for target in modules)
        rows.append(f"<tr><th>{html.escape(source)}</th>{cells}</tr>")
    return f'<table class="matrix"><thead><tr><th>uses → </th>{head}</tr></thead><tbody>{"".join(rows)}</tbody></table>'


# ---------- rendering ----------
def render_all() -> list[Path]:
    if not MMDC.exists():
        print("mmdc missing – skipping rendering (npm i -D @mermaid-js/mermaid-cli)")
        return []
    SVG_DIR.mkdir(parents=True, exist_ok=True)
    font_css = ("<style>@font-face{font-family:'Manrope';font-weight:200 800;src:url(data:font/woff2;base64,"
                + base64.b64encode(FONT_FILE.read_bytes()).decode() + ") format('woff2');}</style>")
    rendered = []
    with tempfile.TemporaryDirectory() as tmp:
        theme = Path(tmp) / "theme.json"
        theme.write_text(json.dumps(THEME))
        puppeteer = Path(tmp) / "puppeteer.json"
        puppeteer.write_text(json.dumps({"executablePath": CHROME_PATH, "args": ["--no-sandbox"]}))
        for source in sorted(SRC_DIR.glob("*.mmd")):
            target = SVG_DIR / (source.stem + ".svg")
            result = subprocess.run([str(MMDC), "-i", str(source), "-o", str(target), "-c", str(theme), "-p", str(puppeteer), "-b", "white"],
                                    capture_output=True, text=True)
            if result.returncode != 0 or not target.exists():
                sys.exit(f"render failed: {source.name}\n{result.stderr}")
            svg = target.read_text()
            target.write_text(re.sub(r"(<svg[^>]*>)", r"\1" + font_css.replace("\\", "\\\\"), svg, count=1))
            rendered.append(target)
    return rendered


def title_of(source: Path) -> str:
    match = re.search(r'title:\s*"([^"]+)"', source.read_text())
    return match.group(1) if match else source.stem


def write_index(rendered: list[Path], matrix: str) -> None:
    sections = []
    for svg in rendered:
        source = SRC_DIR / (svg.stem + ".mmd")
        kind = "generated from code" if source.name in GENERATED else "maintained with every change"
        data = base64.b64encode(svg.read_bytes()).decode()
        extra = f"<h3>Dependency matrix (imported names)</h3>{matrix}" if svg.stem.startswith("08") else ""
        sections.append(f'<section><h2>{html.escape(title_of(source))}</h2><p class="kind">{kind}</p>'
                        f'<img src="data:image/svg+xml;base64,{data}" alt="{html.escape(title_of(source))}">{extra}</section>')
    (DIAGRAM_DIR / "index.html").write_text(f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Auftragsrechner – diagrams</title>
<style>body{{margin:0;background:#f4faf6;color:#1b2e24;font:15px/1.5 "Segoe UI",system-ui,sans-serif}}
main{{max-width:1100px;margin:0 auto;padding:16px}}h1{{font-size:24px}}section{{background:#fff;border:1px solid #d5e5da;border-radius:14px;padding:14px;margin:16px 0}}
h2{{font-size:18px;margin:0}}.kind{{color:#5b7166;font-size:13px;margin:2px 0 10px}}img{{max-width:100%;height:auto}}
.matrix{{border-collapse:collapse;font-size:12px;display:block;overflow-x:auto}}.matrix th,.matrix td{{border:1px solid #d5e5da;padding:3px 6px;text-align:center}}</style>
</head><body><main><h1>Onlogist Auftragsrechner – diagrams</h1>{"".join(sections)}</main></body></html>""")


def main() -> None:
    deps = module_imports()
    (SRC_DIR / "07-data-model.mmd").write_text(build_data_model())
    (SRC_DIR / "08-module-dependencies.mmd").write_text(build_dependencies(deps))
    rendered = render_all()
    if rendered:
        write_index(rendered, dependency_matrix(deps))
    print(f"diagrams: {len(rendered)} rendered")


if __name__ == "__main__":
    main()
