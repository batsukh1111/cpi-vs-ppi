import json
from datetime import datetime
from pathlib import Path

import openpyxl

wb = openpyxl.load_workbook(r"D:\CPI VS PPI.xlsx", data_only=True)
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
            if v is None:
                values.append(None)
            else:
                try:
                    values.append(round(float(v), 2))
                except (TypeError, ValueError):
                    values.append(None)
        # trim trailing Nones to month count later
        items.append({"name": str(name).strip(), "values": values})
    return items


cpi_months = months(cpi)
ppi_months = months(ppi)
assert cpi_months == ppi_months, (cpi_months, ppi_months)
n = len(cpi_months)

cpi_items = series(cpi)
ppi_items = series(ppi)
ppi_by_name = {p["name"]: p["values"][:n] for p in ppi_items}

# category mapping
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


products = []
for item in cpi_items:
    name = item["name"]
    cvals = item["values"][:n]
    pvals = ppi_by_name.get(name)
    if pvals is None:
        # try fuzzy: same after collapsing spaces
        key = " ".join(name.split())
        pvals = None
        for kn, kv in ppi_by_name.items():
            if " ".join(kn.split()) == key:
                pvals = kv
                break
    if pvals is None:
        pvals = [None] * n
    else:
        pvals = pvals[:n]
    has_ppi = any(v is not None for v in pvals)
    has_cpi = any(v is not None for v in cvals)
    products.append(
        {
            "name": name,
            "category": category(name),
            "cpi": cvals,
            "ppi": pvals,
            "hasPpi": has_ppi,
            "hasCpi": has_cpi,
        }
    )

payload = {
    "title": "Гол нэрийн барааны зах зээлийн болон үйлдвэрлэгчийн үнэ",
    "sourceNote": "Хэрэглээний үнэ (зах зээл) ба үйлдвэрлэгчийн үнэ. Нэгж: төгрөг.",
    "updated": "2026-07",
    "months": cpi_months,
    "products": products,
}

out = Path(__file__).resolve().parent / "cpi-vs-ppi-dashboard" / "data" / "prices.json"
if not out.parent.exists():
    out = Path(__file__).resolve().parent / "data" / "prices.json"
out.parent.mkdir(parents=True, exist_ok=True)
text = json.dumps(payload, ensure_ascii=False, indent=2)
out.write_text(text, encoding="utf-8")
js = out.parent.parent / "js" / "data.js"
if js.parent.exists():
    js.write_text("window.PRICE_DATA = " + text + ";\n", encoding="utf-8")

print("months", n, cpi_months[0], "->", cpi_months[-1])
print("products", len(products))
for p in products:
    last_c = next((v for v in reversed(p["cpi"]) if v is not None), None)
    last_p = next((v for v in reversed(p["ppi"]) if v is not None), None)
    gap = None
    pct = None
    if last_c is not None and last_p is not None and last_p != 0:
        gap = round(last_c - last_p, 1)
        pct = round((last_c / last_p - 1) * 100, 1)
    print(f"- {p['category']:28} | {p['name'][:48]:48} | CPI={last_c} PPI={last_p} gap={gap} {pct}%")
