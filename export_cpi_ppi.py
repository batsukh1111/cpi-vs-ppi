"""Excel (CPI VS PPI.xlsx) → data/prices.json + js/data.js

Хоосон нүд (None) хэвээр үлдэнэ. Дараа нөхөж оруулахад дахин ажиллуулна.
"""
import json
import sys
from datetime import datetime
from pathlib import Path

import openpyxl

HERE = Path(__file__).resolve().parent
CANDIDATES = []
if len(sys.argv) > 1:
    CANDIDATES.append(Path(sys.argv[1]))
CANDIDATES.extend(
    [
        Path(r"D:\CPI VS PPI.xlsx"),
        HERE / "CPI VS PPI.xlsx",
        HERE.parent / "CPI VS PPI.xlsx",
    ]
)
SRC = next((p for p in CANDIDATES if p and p.exists()), None)
if SRC is None:
    raise SystemExit("Excel олдсонгүй. D:\\CPI VS PPI.xlsx эсвэл замыг аргументаар өгнө үү.")

wb = openpyxl.load_workbook(SRC, data_only=True)
cpi = wb["Хэрэглээний үнэ (гол бараа)"]
ppi = wb["Үйлдвэрлэгчийн үнэ"]


def months(ws):
    out = []
    for cell in ws[1][1:]:
        v = cell.value
        if isinstance(v, datetime):
            out.append(v.strftime("%Y-%m"))
        elif v is None:
            break
        else:
            out.append(str(v))
    return out


def series(ws):
    items = []
    for row in ws.iter_rows(min_row=2, values_only=True):
        name = row[0]
        if not name:
            continue
        values = []
        for v in row[1:]:
            if v is None or v == "":
                values.append(None)
            else:
                try:
                    values.append(round(float(v), 2))
                except (TypeError, ValueError):
                    values.append(None)
        items.append({"name": str(name).strip(), "values": values})
    return items


def norm(name: str) -> str:
    return " ".join(name.split())


def category(name: str) -> str:
    n = name.lower()
    if "мах" in n:
        return "Мах"
    if "гурил" in n or "талх" in n or "будаа" in n:
        return "Гурил, талх, будаа"
    if "сүү" in n or "тараг" in n or "өндөг" in n or "цөцгийн" in n:
        return "Сүү, сүүн бүтээгдэхүүн, өндөг"
    if "тос" in n:
        return "Тос"
    if any(x in n for x in ("байцай", "лууван", "манжин", "сонгино", "төмс", "алим")):
        return "Хүнсний ногоо, жимс"
    if "бензин" in n or "дизел" in n:
        return "Түлш"
    if "чихэр" in n or "цай" in n:
        return "Бусад хүнс"
    return "Бусад"


cpi_months = months(cpi)
ppi_months = months(ppi)
if cpi_months != ppi_months:
    raise SystemExit(f"Сарын багана таарахгүй: {cpi_months} vs {ppi_months}")
n = len(cpi_months)

cpi_items = series(cpi)
ppi_items = series(ppi)
cpi_by = {norm(p["name"]): p for p in cpi_items}
ppi_by = {norm(p["name"]): p for p in ppi_items}

order = []
seen = set()
for item in cpi_items + ppi_items:
    key = norm(item["name"])
    if key not in seen:
        seen.add(key)
        order.append(item["name"])


def pad(vals):
    vals = (vals or [])[:n]
    return vals + [None] * (n - len(vals))


products = []
for name in order:
    key = norm(name)
    cvals = pad(cpi_by[key]["values"] if key in cpi_by else None)
    pvals = pad(ppi_by[key]["values"] if key in ppi_by else None)
    products.append(
        {
            "name": name,
            "category": category(name),
            "cpi": cvals,
            "ppi": pvals,
            "hasPpi": any(v is not None for v in pvals),
            "hasCpi": any(v is not None for v in cvals),
            "cpiMonths": sum(v is not None for v in cvals),
            "ppiMonths": sum(v is not None for v in pvals),
        }
    )

missing = [
    {
        "name": p["name"],
        "needCpi": not p["hasCpi"],
        "needPpi": not p["hasPpi"],
        "cpiMonths": p["cpiMonths"],
        "ppiMonths": p["ppiMonths"],
    }
    for p in products
    if (not p["hasCpi"]) or (not p["hasPpi"])
]

payload = {
    "title": "Гол нэрийн барааны зах зээлийн болон үйлдвэрлэгчийн үнэ",
    "sourceNote": "Хэрэглээний үнэ (зах зээл) ба үйлдвэрлэгчийн үнэ. Нэгж: төгрөг. Хоосон нүд = дараа нөхнө.",
    "sourceFile": str(SRC),
    "updated": cpi_months[-1] if cpi_months else None,
    "months": cpi_months,
    "products": products,
    "missing": missing,
}

out = HERE / "data" / "prices.json"
if not out.parent.exists():
    alt = HERE / "cpi-vs-ppi-dashboard" / "data" / "prices.json"
    if alt.parent.exists():
        out = alt
out.parent.mkdir(parents=True, exist_ok=True)
text = json.dumps(payload, ensure_ascii=False, indent=2)
out.write_text(text, encoding="utf-8")
js = out.parent.parent / "js" / "data.js"
if js.parent.exists():
    js.write_text("window.PRICE_DATA = " + text + ";\n", encoding="utf-8")

print("source", SRC)
print("months", n, cpi_months[0], "->", cpi_months[-1])
print("products", len(products), "missing", len(missing))
for p in products:
    last_c = next((v for v in reversed(p["cpi"]) if v is not None), None)
    last_p = next((v for v in reversed(p["ppi"]) if v is not None), None)
    flag = ""
    if not p["hasPpi"] or not p["hasCpi"]:
        parts = []
        if not p["hasCpi"]:
            parts.append("ХҮИ алга")
        if not p["hasPpi"]:
            parts.append("ҮҮИ алга")
        flag = "  [" + ", ".join(parts) + "]"
    print(f"- {p['name'][:50]:50} | CPI={last_c} PPI={last_p}{flag}")
