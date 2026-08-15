/* CPI (зах зээл) vs PPI (үйлдвэрлэгч) dashboard */

const SHORT = {
  "Цагаан будаа, 1 кг, Хятад": "Цагаан будаа",
  "Гурил, дээд зэрэг, савласан, 1 кг": "Гурил, дээд",
  "Гурил, 1-р зэрэг, савласан,  1 кг": "Гурил, 1-р",
  "Гурил, 2-р зэрэг, савласан, 1 кг": "Гурил, 2-р",
  'Талх, зүсээгүй, ууттай, "Атар талх", 600 гр, 1 ш': "Атар талх",
  'Талх, зүссэн, ууттай, "Мишээл", 600 гр, 1 ш': "Мишээл талх",
  'Талх, ууттай, "Хөх тарианы хар талх " 300 гр, 1 ш': "Хар талх",
  "Yхрийн мах, ястай, 1 кг": "Үхрийн мах, ястай",
  "Yхрийн мах, гуяны цул, 1 кг": "Үхрийн мах, гуя",
  "Хонины мах, ястай, 1 кг": "Хонины мах",
  "Ямааны мах, ястай, 1 кг": "Ямааны мах",
  "Адууны мах, ястай, 1 кг": "Адууны мах",
  "Сүү, үнээний, задгай, 1 л": "Сүү, задгай",
  'Сүү, ууттай, "Элекстра" 500 гр, 1 уут': "Сүү, Элекстра",
  'Сүү, хайрцагтай, "Миний монгол", 1 л': "Сүү, Миний монгол",
  'Тараг, ууттай, "Цөцгийтэй", 1 уут': "Тараг",
  "Өндөг, 1 ш, энгийн": "Өндөг",
  "Ургамлын тос, савласан, 1 л": "Ургамлын тос",
  "Цөцгийн тос, боодолтой, 82% тослогтой, 200 гр": "Цөцгийн тос",
  "Алим, 1кг, импорт": "Алим",
  "Бөөрөнхий байцай, 1кг": "Байцаа",
  "Лууван,1 кг": "Лууван",
  "Хүрэн манжин,1 кг": "Манжин",
  "Бөөрөнхий сонгино, 1 кг": "Сонгино",
  "Төмс, 1кг, Монгол": "Төмс",
  "Элсэн чихэр, ууттай, 1 кг": "Элсэн чихэр",
  "Гүрж ногоон цай, пакеттай,  90 гр, энгийн, 1 уут": "Ногоон цай",
  "Бензин, А-92, 1 литр": "Бензин А-92",
  "Дизелийн түлш, 1 литр": "Дизель",
};

const SPARK_KEYS = [
  "Yхрийн мах, ястай, 1 кг",
  "Yхрийн мах, гуяны цул, 1 кг",
  "Хонины мах, ястай, 1 кг",
  "Гурил, дээд зэрэг, савласан, 1 кг",
  'Талх, зүссэн, ууттай, "Мишээл", 600 гр, 1 ш',
  "Ургамлын тос, савласан, 1 л",
  "Бензин, А-92, 1 литр",
  "Дизелийн түлш, 1 литр",
];

const charts = {};
let DATA = null;
let rows = [];
let selected = 0;
let sortKey = "markup";
let sortDir = -1;

function niceName(name) {
  if (SHORT[name]) return SHORT[name];
  const s = String(name).replace(/^Yхрийн/, "Үхрийн");
  const cut = s.split(",")[0].trim();
  return cut || s;
}

function monthLabel(ym) {
  const [y, m] = ym.split("-");
  return `${y}.${m}`;
}

function fmtMnt(n, digits = 0) {
  if (n == null || Number.isNaN(n)) return "—";
  return n.toLocaleString("mn-MN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtPct(n, digits = 1) {
  if (n == null || Number.isNaN(n)) return "—";
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(digits)}%`;
}

function lastPair(cpi, ppi) {
  for (let i = cpi.length - 1; i >= 0; i--) {
    if (cpi[i] != null && ppi[i] != null) return { i, c: cpi[i], p: ppi[i] };
  }
  return null;
}

function lastVal(arr) {
  for (let i = arr.length - 1; i >= 0; i--) {
    if (arr[i] != null) return { i, v: arr[i] };
  }
  return null;
}

function chg(now, then) {
  if (now == null || then == null || then === 0) return null;
  return ((now / then) - 1) * 100;
}

function markupAt(cpi, ppi, i) {
  if (cpi[i] == null || ppi[i] == null || ppi[i] === 0) return null;
  return ((cpi[i] / ppi[i]) - 1) * 100;
}

function median(vals) {
  const a = vals.filter((v) => v != null).sort((x, y) => x - y);
  if (!a.length) return null;
  const mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
}

function mean(vals) {
  const a = vals.filter((v) => v != null);
  if (!a.length) return null;
  return a.reduce((s, v) => s + v, 0) / a.length;
}

function indexSeries(arr) {
  const base = arr.find((v) => v != null);
  if (base == null || base === 0) return arr.map(() => null);
  return arr.map((v) => (v == null ? null : (v / base) * 100));
}

function buildRows() {
  const months = DATA.months;
  const last = months.length - 1;
  const yoy = last - 12;
  return DATA.products.map((p, idx) => {
    const pair = lastPair(p.cpi, p.ppi);
    const lc = lastVal(p.cpi);
    const lp = lastVal(p.ppi);
    const mk = pair ? ((pair.c / pair.p) - 1) * 100 : null;
    const gap = pair ? pair.c - pair.p : null;
    const mk12 = pair && pair.i >= 12 ? markupAt(p.cpi, p.ppi, pair.i - 12) : null;
    const cpiMonths = p.cpiMonths ?? p.cpi.filter((v) => v != null).length;
    const ppiMonths = p.ppiMonths ?? p.ppi.filter((v) => v != null).length;
    return {
      idx,
      name: p.name,
      short: niceName(p.name),
      category: p.category,
      hasPpi: p.hasPpi,
      hasCpi: p.hasCpi,
      cpiMonths,
      ppiMonths,
      incomplete: !p.hasCpi || !p.hasPpi,
      cpi: lc ? lc.v : null,
      ppi: lp ? lp.v : null,
      gap,
      markup: mk,
      cpiMom: lc && lc.i > 0 ? chg(lc.v, p.cpi[lc.i - 1]) : null,
      ppiMom: lp && lp.i > 0 ? chg(lp.v, p.ppi[lp.i - 1]) : null,
      cpiYoy: lc && yoy >= 0 ? chg(lc.v, p.cpi[yoy]) : null,
      ppiYoy: lp && yoy >= 0 ? chg(lp.v, p.ppi[yoy]) : null,
      spreadChg: mk != null && mk12 != null ? mk - mk12 : null,
      pair,
    };
  });
}

function destroyChart(id) {
  if (charts[id]) {
    charts[id].destroy();
    charts[id] = null;
  }
}

function chartTheme() {
  Chart.defaults.color = "#9aa3b2";
  Chart.defaults.borderColor = "rgba(255,255,255,0.07)";
  Chart.defaults.font.family = "'IBM Plex Sans', system-ui, sans-serif";
  Chart.defaults.font.size = 11;
  Chart.defaults.plugins.legend.labels.boxWidth = 10;
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.tooltip.backgroundColor = "#171f2a";
  Chart.defaults.plugins.tooltip.titleColor = "#f3f1ea";
  Chart.defaults.plugins.tooltip.bodyColor = "#f3f1ea";
  Chart.defaults.plugins.tooltip.borderColor = "rgba(232,184,109,0.25)";
  Chart.defaults.plugins.tooltip.borderWidth = 1;
}

function lineOpts(extra = {}) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: { legend: { position: "top" } },
    scales: {
      x: {
        ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 10 },
        grid: { color: "rgba(255,255,255,0.04)" },
      },
      y: {
        grid: { color: "rgba(255,255,255,0.05)" },
        ticks: { callback: (v) => fmtMnt(v) },
      },
    },
    ...extra,
  };
}

function setTab(name) {
  document.querySelectorAll(".tab").forEach((t) => {
    t.classList.toggle("active", t.dataset.tab === name);
  });
  document.querySelectorAll(".panel").forEach((p) => {
    p.classList.toggle("active", p.id === `panel-${name}`);
  });
  if (location.hash.replace("#", "") !== name) {
    history.replaceState(null, "", `#${name}`);
  }
  requestAnimationFrame(() => {
    Object.values(charts).forEach((c) => c && c.resize());
  });
}

function syncChips() {
  document.querySelectorAll("#productChips .chip").forEach((c) => {
    c.classList.toggle("active", +c.dataset.idx === selected);
  });
}

function openProduct(idx) {
  selected = idx;
  const catEl = document.getElementById("catFilter");
  catEl.value = "Бүгд";
  fillProductSelect();
  document.getElementById("productSelect").value = String(idx);
  syncChips();
  renderProduct();
  setTab("product");
}

function renderKpis() {
  const compared = rows.filter((r) => r.markup != null);
  const incomplete = rows.filter((r) => r.incomplete);
  const med = median(compared.map((r) => r.markup));
  const above = compared.filter((r) => r.markup > 0).length;
  const widened = compared.filter((r) => r.spreadChg != null && r.spreadChg > 1).length;
  const narrowed = compared.filter((r) => r.spreadChg != null && r.spreadChg < -1).length;
  const top = [...compared].sort((a, b) => b.markup - a.markup)[0];
  const meat = rows.find((r) => r.name.startsWith("Yхрийн мах, ястай"));

  const items = [
    {
      label: "Харьцуулсан бараа",
      value: `${compared.length}`,
      sub: `нийт ${rows.length} нэр` + (incomplete.length ? ` · ${incomplete.length} нэр дутуу` : ""),
    },
    {
      label: "Медиан зөрүү",
      value: fmtPct(med),
      sub: `зах зээл үйлдвэрлэгчээс өндөр`,
    },
    {
      label: "Зах зээл > үйлдвэрлэгч",
      value: `${above} / ${compared.length}`,
      sub: `${compared.length - above} нэр дээр зах зээл хямд`,
    },
    {
      label: "Хамгийн өргөн зөрүү",
      value: top ? fmtPct(top.markup) : "—",
      sub: top ? top.short : "",
    },
    {
      label: "Үхрийн ястай мах",
      value: meat ? fmtPct(meat.markup) : "—",
      sub: meat ? `зах ${fmtMnt(meat.cpi)} · үйлдв. ${fmtMnt(meat.ppi)}` : "",
    },
    {
      label: "12 сард зөрүү",
      value: `+${widened} / −${narrowed}`,
      sub: "өргөссөн / нарийссан (1 п.н.+)",
    },
  ];

  document.getElementById("kpiGrid").innerHTML = items
    .map(
      (k) => `<article class="kpi"><div class="label">${k.label}</div>
        <div class="value">${k.value}</div>
        <div class="sub">${k.sub}</div></article>`
    )
    .join("");
}

function renderBriefing() {
  const compared = rows.filter((r) => r.markup != null);
  const med = median(compared.map((r) => r.markup));
  const tops = [...compared].sort((a, b) => b.markup - a.markup).slice(0, 4);
  const meat = rows.find((r) => r.name.startsWith("Yхрийн мах, ястай"));
  const meatCpiYoy = meat?.cpiYoy;
  const meatPpiYoy = meat?.ppiYoy;
  const last = monthLabel(DATA.months[DATA.months.length - 1]);
  const incomplete = rows.filter((r) => r.incomplete);
  document.getElementById("briefingMeta").textContent =
    `${DATA.months[0].replace("-", ".")}–${last} · ${compared.length} барааг харьцуулсан` +
    (incomplete.length ? ` · ${incomplete.length} нэр дээр үнэ дутуу` : "") +
    ` · нэгж: төгрөг`;
  const topStr = tops.map((t) => `${t.short} (${fmtPct(t.markup)})`).join(", ");
  const missNote = incomplete.length
    ? ` ${incomplete.length} бараанд үнэ хараахан ороогүй — Excel-д нөхөхөд график автоматаар нэмэгдэнэ.`
    : "";
  document.getElementById("briefingText").innerHTML =
    `${last}-д харьцуулсан барааны <b>медиа зөрүү ${fmtPct(med)}</b>. ` +
    `Зах зээлийн үнэ үйлдвэрлэгчээс хамгийн ихээр ${topStr} дээр өндөр. ` +
    (meat
      ? `Үхрийн ястай махны зөрүү <b>${fmtPct(meat.markup)}</b> (зах ${fmtMnt(meat.cpi)}₮, үйлдвэрлэгч ${fmtMnt(meat.ppi)}₮` +
        (meatCpiYoy != null ? `; зах зээл жилийн ${fmtPct(meatCpiYoy)}, үйлдвэрлэгч ${fmtPct(meatPpiYoy)}` : "") +
        `).`
      : "") +
    missNote;
}

function renderOverview() {
  const compared = rows.filter((r) => r.markup != null).sort((a, b) => a.markup - b.markup);
  destroyChart("markup");
  charts.markup = new Chart(document.getElementById("chartMarkup"), {
    type: "bar",
    data: {
      labels: compared.map((r) => r.short),
      datasets: [
        {
          label: "Зөрүү %",
          data: compared.map((r) => +r.markup.toFixed(1)),
          backgroundColor: compared.map((r) =>
            r.markup >= 50
              ? "rgba(255,122,114,0.85)"
              : r.markup >= 0
                ? "rgba(232,184,109,0.85)"
                : "rgba(61,214,140,0.8)"
          ),
          borderRadius: 4,
          barPercentage: 0.78,
        },
      ],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            afterBody: (items) => {
              const r = compared[items[0].dataIndex];
              return `Зах ${fmtMnt(r.cpi)}₮ · Үйлдв. ${fmtMnt(r.ppi)}₮`;
            },
          },
        },
      },
      onClick: (_e, els) => {
        if (els[0]) openProduct(compared[els[0].index].idx);
      },
      scales: {
        x: {
          grid: { color: "rgba(255,255,255,0.05)" },
          ticks: { callback: (v) => `${v}%` },
        },
        y: { grid: { display: false }, ticks: { font: { size: 10 } } },
      },
    },
  });

  const cats = {};
  compared.forEach((r) => {
    (cats[r.category] ||= []).push(r.markup);
  });
  const catRows = Object.entries(cats)
    .map(([k, v]) => ({ k, m: mean(v), n: v.length }))
    .sort((a, b) => b.m - a.m);
  destroyChart("cat");
  charts.cat = new Chart(document.getElementById("chartCat"), {
    type: "bar",
    data: {
      labels: catRows.map((c) => c.k),
      datasets: [
        {
          label: "Дундаж зөрүү %",
          data: catRows.map((c) => +c.m.toFixed(1)),
          backgroundColor: "rgba(94,224,208,0.75)",
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { maxRotation: 35, minRotation: 0, font: { size: 10 } }, grid: { display: false } },
        y: { ticks: { callback: (v) => `${v}%` }, grid: { color: "rgba(255,255,255,0.05)" } },
      },
    },
  });
  document.getElementById("catNotes").innerHTML = catRows
    .map((c) => `<li>${c.k}: дундаж ${fmtPct(c.m)} · ${c.n} бараа</li>`)
    .join("");

  const ranked = [...compared].sort((a, b) => b.markup - a.markup);
  const show = [...ranked.slice(0, 6), ...ranked.slice(-3)];
  const seen = new Set();
  const uniq = show.filter((r) => (seen.has(r.idx) ? false : seen.add(r.idx)));
  document.querySelector("#topGapTable tbody").innerHTML = uniq
    .map((r, i) => {
      const cls = r.markup >= 0 ? "up" : "down";
      return `<tr data-idx="${r.idx}">
        <td>${i + 1}</td>
        <td>${r.short}</td>
        <td class="num">${fmtMnt(r.cpi)}</td>
        <td class="num">${fmtMnt(r.ppi)}</td>
        <td class="num chg ${cls}">${fmtPct(r.markup)}</td>
      </tr>`;
    })
    .join("");
  document.querySelectorAll("#topGapTable tbody tr").forEach((tr) => {
    tr.addEventListener("click", () => openProduct(+tr.dataset.idx));
  });

  const spread = compared
    .filter((r) => r.spreadChg != null)
    .sort((a, b) => a.spreadChg - b.spreadChg);
  destroyChart("spreadChg");
  charts.spreadChg = new Chart(document.getElementById("chartSpreadChg"), {
    type: "bar",
    data: {
      labels: spread.map((r) => r.short),
      datasets: [
        {
          label: "Зөрүүний өөрчлөлт, п.н.",
          data: spread.map((r) => +r.spreadChg.toFixed(1)),
          backgroundColor: spread.map((r) =>
            r.spreadChg >= 0 ? "rgba(255,122,114,0.82)" : "rgba(61,214,140,0.82)"
          ),
          borderRadius: 4,
        },
      ],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      onClick: (_e, els) => {
        if (els[0]) openProduct(spread[els[0].index].idx);
      },
      scales: {
        x: { ticks: { callback: (v) => `${v}` }, grid: { color: "rgba(255,255,255,0.05)" } },
        y: { grid: { display: false }, ticks: { font: { size: 10 } } },
      },
    },
  });

  const grid = document.getElementById("sparkGrid");
  grid.innerHTML = "";
  SPARK_KEYS.forEach((name) => {
    const p = DATA.products.find((x) => x.name === name);
    if (!p) return;
    const r = rows.find((x) => x.name === name);
    const el = document.createElement("button");
    el.type = "button";
    el.className = "spark";
    el.innerHTML = `<div class="name">${niceName(name)}</div>
      <div class="nums"><span>Зах <b>${fmtMnt(r.cpi)}</b></span>
      <span>Үйлдв. <b>${r.ppi != null ? fmtMnt(r.ppi) : "—"}</b></span></div>
      <canvas></canvas>
      <div class="mk ${r.markup != null && r.markup >= 0 ? "chg up" : "chg down"}">${
        r.markup != null ? `зөрүү ${fmtPct(r.markup)}` : "ҮҮИ алга"
      }</div>`;
    grid.appendChild(el);
    const ctx = el.querySelector("canvas");
    const c = new Chart(ctx, {
      type: "line",
      data: {
        labels: DATA.months,
        datasets: [
          {
            data: p.cpi,
            borderColor: "#e8b86d",
            borderWidth: 1.6,
            pointRadius: 0,
            tension: 0.25,
            fill: false,
          },
          {
            data: p.ppi,
            borderColor: "#5ee0d0",
            borderWidth: 1.6,
            pointRadius: 0,
            tension: 0.25,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: { x: { display: false }, y: { display: false } },
      },
    });
    charts[`spark-${name}`] = c;
    el.addEventListener("click", () => openProduct(r.idx));
  });

  renderMissing();
}

function missWhy(r) {
  const parts = [];
  if (!r.hasCpi) parts.push("зах зээлийн үнэ алга");
  else if (r.cpiMonths < DATA.months.length) parts.push(`зах ${r.cpiMonths}/${DATA.months.length} сар`);
  if (!r.hasPpi) parts.push("үйлдвэрлэгчийн үнэ алга");
  else if (r.ppiMonths < DATA.months.length) parts.push(`үйлдв. ${r.ppiMonths}/${DATA.months.length} сар`);
  return parts.join(" · ");
}

function renderMissing() {
  const card = document.getElementById("missingCard");
  const box = document.getElementById("missingList");
  const miss = rows.filter((r) => r.incomplete);
  if (!miss.length) {
    card.hidden = true;
    box.innerHTML = "";
    return;
  }
  card.hidden = false;
  box.innerHTML = miss
    .map(
      (r) => `<button type="button" class="miss" data-idx="${r.idx}">
        <span class="n">${r.short}</span>
        <span class="w">${missWhy(r)}</span>
      </button>`
    )
    .join("");
  box.querySelectorAll(".miss").forEach((btn) => {
    btn.addEventListener("click", () => openProduct(+btn.dataset.idx));
  });
}

function fillProductSelect() {
  const cat = document.getElementById("catFilter").value;
  const sel = document.getElementById("productSelect");
  const list = DATA.products
    .map((p, i) => ({ p, i }))
    .filter((x) => cat === "Бүгд" || x.p.category === cat);
  sel.innerHTML = list
    .map((x) => {
      const gap = !x.p.hasCpi || !x.p.hasPpi ? " (дутуу)" : "";
      return `<option value="${x.i}">${niceName(x.p.name)}${gap}</option>`;
    })
    .join("");
  if (![...sel.options].some((o) => +o.value === selected)) {
    selected = list[0] ? list[0].i : 0;
  }
  sel.value = String(selected);
}

function renderProduct() {
  const p = DATA.products[selected];
  if (!p) return;
  const r = rows[selected];
  const months = DATA.months.map(monthLabel);

  document.getElementById("productStats").innerHTML = [
    ["Зах зээлийн үнэ", `${fmtMnt(r.cpi)} ₮`, `сар ${fmtPct(r.cpiMom)} · жил ${fmtPct(r.cpiYoy)}`],
    ["Үйлдвэрлэгчийн үнэ", r.ppi != null ? `${fmtMnt(r.ppi)} ₮` : "алга", `сар ${fmtPct(r.ppiMom)} · жил ${fmtPct(r.ppiYoy)}`],
    ["Зөрүү", r.gap != null ? `${fmtMnt(r.gap)} ₮` : "—", r.markup != null ? fmtPct(r.markup) : "харьцуулах ҮҮИ алга"],
    ["Зөрүү, 12 сар", r.spreadChg != null ? `${r.spreadChg >= 0 ? "+" : ""}${r.spreadChg.toFixed(1)} п.н.` : "—",
      r.spreadChg == null ? "" : r.spreadChg > 1 ? "өргөссөн" : r.spreadChg < -1 ? "нарийссан" : "тогтвортой"],
  ]
    .map(
      ([k, v, s]) => `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`
    )
    .join("");

  let insight;
  if (r.markup == null) {
    insight = `${r.short}: зах зээлийн үнэ ${fmtMnt(r.cpi)}₮ (жилийн ${fmtPct(r.cpiYoy)}). Үйлдвэрлэгчийн үнэ энэ нэр дээр алга тул зөрүү тооцоогүй.`;
  } else {
    const dir =
      r.spreadChg == null
        ? ""
        : r.spreadChg > 1
          ? ` Сүүлийн 12 сард зөрүү ${r.spreadChg.toFixed(1)} пунктээр өргөссөн — зах зээл үйлдвэрлэгчээс хурдан өссөн.`
          : r.spreadChg < -1
            ? ` Сүүлийн 12 сард зөрүү ${Math.abs(r.spreadChg).toFixed(1)} пунктээр нарийссан.`
            : " Сүүлийн 12 сард зөрүү харьцангуй тогтвортой.";
    const who =
      r.cpiYoy != null && r.ppiYoy != null
        ? r.cpiYoy > r.ppiYoy + 1
          ? " Жилийн дүнгээр зах зээлийн үнэ үйлдвэрлэгчийн үнээс илүү хурдан өсчээ."
          : r.ppiYoy > r.cpiYoy + 1
            ? " Жилийн дүнгээр үйлдвэрлэгчийн үнэ зах зээлээс илүү хурдан өсчээ."
            : " Жилийн өсөлт хоёр талд ойролцоо."
        : "";
    insight =
      `${r.short}: зах зээлийн үнэ үйлдвэрлэгчийн үнээс <b>${fmtPct(r.markup)}</b> ` +
      `(${fmtMnt(r.gap)}₮) ${r.markup >= 0 ? "өндөр" : "бага"}.` +
      dir +
      who;
  }
  document.getElementById("productInsight").innerHTML = insight;

  destroyChart("price");
  charts.price = new Chart(document.getElementById("chartPrice"), {
    type: "line",
    data: {
      labels: months,
      datasets: [
        {
          label: "Зах зээл (ХҮИ)",
          data: p.cpi,
          borderColor: "#e8b86d",
          backgroundColor: "rgba(232,184,109,0.12)",
          borderWidth: 2.4,
          pointRadius: 2,
          pointHoverRadius: 5,
          tension: 0.22,
          fill: false,
        },
        {
          label: "Үйлдвэрлэгч (ҮҮИ)",
          data: p.ppi,
          borderColor: "#5ee0d0",
          backgroundColor: "rgba(94,224,208,0.12)",
          borderWidth: 2.4,
          pointRadius: 2,
          pointHoverRadius: 5,
          tension: 0.22,
          fill: false,
        },
      ],
    },
    options: {
      ...lineOpts(),
      plugins: {
        legend: { position: "top" },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.dataset.label}: ${fmtMnt(ctx.parsed.y, 1)}₮`,
          },
        },
      },
    },
  });

  const spread = p.cpi.map((_, i) => markupAt(p.cpi, p.ppi, i));
  destroyChart("spread");
  charts.spread = new Chart(document.getElementById("chartSpread"), {
    type: "line",
    data: {
      labels: months,
      datasets: [
        {
          label: "Зөрүү %",
          data: spread,
          borderColor: "#ff7a72",
          backgroundColor: "rgba(255,122,114,0.16)",
          borderWidth: 2.2,
          pointRadius: 2,
          tension: 0.22,
          fill: true,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (c) => `${c.parsed.y?.toFixed(1)}%` } },
      },
      scales: {
        x: { ticks: { maxTicksLimit: 10 }, grid: { color: "rgba(255,255,255,0.04)" } },
        y: {
          ticks: { callback: (v) => `${v}%` },
          grid: { color: "rgba(255,255,255,0.05)" },
        },
      },
    },
  });

  destroyChart("index");
  charts.index = new Chart(document.getElementById("chartIndex"), {
    type: "line",
    data: {
      labels: months,
      datasets: [
        {
          label: "Зах зээл индекс",
          data: indexSeries(p.cpi),
          borderColor: "#e8b86d",
          borderWidth: 2.3,
          pointRadius: 0,
          tension: 0.22,
        },
        {
          label: "Үйлдвэрлэгч индекс",
          data: indexSeries(p.ppi),
          borderColor: "#5ee0d0",
          borderWidth: 2.3,
          pointRadius: 0,
          tension: 0.22,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${c.parsed.y?.toFixed(1)}` } },
      },
      scales: {
        x: { ticks: { maxTicksLimit: 10 }, grid: { color: "rgba(255,255,255,0.04)" } },
        y: { grid: { color: "rgba(255,255,255,0.05)" } },
      },
    },
  });
}

function renderTrends() {
  const months = DATA.months.map(monthLabel);
  const paired = DATA.products.filter((p) => p.hasPpi && p.hasCpi);
  const hint = document.getElementById("avgIndexHint");
  if (hint) hint.textContent = `хоёр үнэтэй ${paired.length} барааны дундаж`;
  const avgCpi = DATA.months.map((_, i) => {
    const xs = paired.map((p) => indexSeries(p.cpi)[i]).filter((v) => v != null);
    return xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : null;
  });
  const avgPpi = DATA.months.map((_, i) => {
    const xs = paired.map((p) => indexSeries(p.ppi)[i]).filter((v) => v != null);
    return xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : null;
  });

  destroyChart("avgIndex");
  charts.avgIndex = new Chart(document.getElementById("chartAvgIndex"), {
    type: "line",
    data: {
      labels: months,
      datasets: [
        {
          label: "Зах зээлийн дундаж индекс",
          data: avgCpi,
          borderColor: "#e8b86d",
          backgroundColor: "rgba(232,184,109,0.1)",
          borderWidth: 2.6,
          pointRadius: 0,
          tension: 0.2,
          fill: true,
        },
        {
          label: "Үйлдвэрлэгчийн дундаж индекс",
          data: avgPpi,
          borderColor: "#5ee0d0",
          backgroundColor: "rgba(94,224,208,0.08)",
          borderWidth: 2.6,
          pointRadius: 0,
          tension: 0.2,
          fill: true,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${c.parsed.y?.toFixed(1)}` } },
      },
      scales: {
        x: { ticks: { maxTicksLimit: 10 }, grid: { color: "rgba(255,255,255,0.04)" } },
        y: { grid: { color: "rgba(255,255,255,0.05)" } },
      },
    },
  });

  const pts = rows.filter((r) => r.cpiYoy != null && r.ppiYoy != null && r.hasPpi);
  const lo = Math.min(...pts.flatMap((r) => [r.cpiYoy, r.ppiYoy])) - 5;
  const hi = Math.max(...pts.flatMap((r) => [r.cpiYoy, r.ppiYoy])) + 5;
  destroyChart("pass");
  charts.pass = new Chart(document.getElementById("chartPass"), {
    type: "scatter",
    data: {
      datasets: [
        {
          label: "Бүтээгдэхүүн",
          data: pts.map((r) => ({ x: r.ppiYoy, y: r.cpiYoy, r })),
          backgroundColor: "rgba(232,184,109,0.85)",
          borderColor: "#e8b86d",
          pointRadius: 6,
          pointHoverRadius: 8,
        },
        {
          label: "Ижил өсөлт",
          data: [
            { x: lo, y: lo },
            { x: hi, y: hi },
          ],
          type: "line",
          borderColor: "rgba(255,255,255,0.28)",
          borderDash: [5, 5],
          pointRadius: 0,
          borderWidth: 1.4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        tooltip: {
          callbacks: {
            label: (c) => {
              if (c.dataset.label === "Ижил өсөлт") return "";
              const r = pts[c.dataIndex];
              return `${r.short}: үйлдв. ${fmtPct(r.ppiYoy)}, зах ${fmtPct(r.cpiYoy)}`;
            },
          },
        },
      },
      onClick: (_e, els) => {
        if (els[0] && els[0].datasetIndex === 0) openProduct(pts[els[0].index].idx);
      },
      scales: {
        x: {
          title: { display: true, text: "Үйлдвэрлэгч, жилийн %" },
          ticks: { callback: (v) => `${v}%` },
          grid: { color: "rgba(255,255,255,0.05)" },
        },
        y: {
          title: { display: true, text: "Зах зээл, жилийн %" },
          ticks: { callback: (v) => `${v}%` },
          grid: { color: "rgba(255,255,255,0.05)" },
        },
      },
    },
  });

  const heatProducts = DATA.products.filter((p) => p.hasPpi);
  const ticks = [0, 6, 12, 18, 24, 30].filter((i) => i < DATA.months.length);
  const head = ["<th class='row'>Бараа</th>"]
    .concat(
      DATA.months.map((m, i) =>
        ticks.includes(i) || i === DATA.months.length - 1
          ? `<th>${monthLabel(m)}</th>`
          : `<th></th>`
      )
    )
    .join("");
  const body = heatProducts
    .map((p) => {
      const cells = p.cpi
        .map((_, i) => {
          const mk = markupAt(p.cpi, p.ppi, i);
          if (mk == null) return `<td class="cell" style="background:#1a2230;color:#6b7280">·</td>`;
          const { bg, fg } = heatColor(mk);
          return `<td class="cell" style="background:${bg};color:${fg}" title="${monthLabel(DATA.months[i])}: ${mk.toFixed(1)}%">${mk >= 100 ? Math.round(mk) : mk.toFixed(0)}</td>`;
        })
        .join("");
      const r = rows.find((x) => x.name === p.name);
      return `<tr><td class="row" title="${p.name}">${r.short}</td>${cells}</tr>`;
    })
    .join("");
  document.getElementById("heatmap").innerHTML = `<table class="heat"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

function heatColor(mk) {
  if (mk < 0) return { bg: "#3dd68c", fg: "#062114" };
  if (mk < 15) return { bg: "#c9b27a", fg: "#1a1308" };
  if (mk < 40) return { bg: "#e8b86d", fg: "#1a1308" };
  if (mk < 80) return { bg: "#e8896a", fg: "#1a0d08" };
  return { bg: "#ff7a72", fg: "#2a0b09" };
}

function renderTable() {
  const sorted = [...rows].sort((a, b) => {
    const av = a[sortKey];
    const bv = b[sortKey];
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    if (typeof av === "string") return av.localeCompare(bv, "mn") * sortDir;
    return (av - bv) * sortDir;
  });
  document.querySelector("#allTable tbody").innerHTML = sorted
    .map((r) => {
      const mkCls = r.markup == null ? "flat" : r.markup >= 0 ? "up" : "down";
      const st = r.incomplete ? ` <span class="status-pill">дутуу</span>` : "";
      return `<tr data-idx="${r.idx}">
        <td>${r.short}${st}</td>
        <td>${r.category}</td>
        <td class="num">${fmtMnt(r.cpi)}</td>
        <td class="num">${r.ppi != null ? fmtMnt(r.ppi) : "—"}</td>
        <td class="num">${r.gap != null ? fmtMnt(r.gap) : "—"}</td>
        <td class="num chg ${mkCls}">${fmtPct(r.markup)}</td>
        <td class="num chg ${clsChg(r.cpiYoy)}">${fmtPct(r.cpiYoy)}</td>
        <td class="num chg ${clsChg(r.ppiYoy)}">${fmtPct(r.ppiYoy)}</td>
        <td class="num chg ${r.spreadChg == null ? "flat" : r.spreadChg > 0 ? "up" : "down"}">${
          r.spreadChg == null ? "—" : `${r.spreadChg >= 0 ? "+" : ""}${r.spreadChg.toFixed(1)} п.н.`
        }</td>
      </tr>`;
    })
    .join("");
  document.querySelectorAll("#allTable tbody tr").forEach((tr) => {
    tr.addEventListener("click", () => openProduct(+tr.dataset.idx));
  });
  document.getElementById("tableHint").textContent = "мөр дарахад график нээнэ";
}

function clsChg(n) {
  if (n == null) return "flat";
  if (n > 0.5) return "up";
  if (n < -0.5) return "down";
  return "flat";
}

function exportCsv() {
  const head = [
    "Бараа",
    "Ангилал",
    "Зах зээл",
    "Үйлдвэрлэгч",
    "Зөрүү ₮",
    "Зөрүү %",
    "Зах зээл жилийн %",
    "Үйлдвэрлэгч жилийн %",
    "Зөрүү 12 сар п.н.",
  ];
  const lines = [head.join(",")];
  rows.forEach((r) => {
    const cells = [
      `"${r.short.replace(/"/g, '""')}"`,
      `"${r.category}"`,
      r.cpi ?? "",
      r.ppi ?? "",
      r.gap != null ? r.gap.toFixed(1) : "",
      r.markup != null ? r.markup.toFixed(2) : "",
      r.cpiYoy != null ? r.cpiYoy.toFixed(2) : "",
      r.ppiYoy != null ? r.ppiYoy.toFixed(2) : "",
      r.spreadChg != null ? r.spreadChg.toFixed(2) : "",
    ];
    lines.push(cells.join(","));
  });
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "cpi-vs-ppi-2026-07.csv";
  a.click();
  URL.revokeObjectURL(a.href);
}

function bindSearch() {
  const input = document.getElementById("globalSearch");
  const box = document.getElementById("searchResults");
  const hide = () => {
    box.hidden = true;
    box.innerHTML = "";
  };
  input.addEventListener("input", () => {
    const q = input.value.trim().toLowerCase();
    if (!q) return hide();
    const hits = rows.filter(
      (r) => r.short.toLowerCase().includes(q) || r.name.toLowerCase().includes(q) || r.category.toLowerCase().includes(q)
    );
    if (!hits.length) {
      box.hidden = false;
      box.innerHTML = `<div class="search-empty">Илэрц алга</div>`;
      return;
    }
    box.hidden = false;
    box.innerHTML = hits
      .slice(0, 10)
      .map(
        (r) => `<button type="button" class="search-hit" data-idx="${r.idx}">
          <span class="search-kind">${r.markup != null ? fmtPct(r.markup) : "ҮҮИ алга"}</span>
          <span>${r.short}</span></button>`
      )
      .join("");
    box.querySelectorAll(".search-hit").forEach((btn) => {
      btn.addEventListener("click", () => {
        hide();
        input.value = "";
        openProduct(+btn.dataset.idx);
      });
    });
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hide();
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-wrap")) hide();
  });
}

function bindUi() {
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => setTab(tab.dataset.tab));
  });
  document.getElementById("btnCsv").addEventListener("click", exportCsv);

  const cats = ["Бүгд", ...new Set(DATA.products.map((p) => p.category))];
  document.getElementById("catFilter").innerHTML = cats
    .map((c) => `<option>${c}</option>`)
    .join("");
  fillProductSelect();
  document.getElementById("catFilter").addEventListener("change", () => {
    fillProductSelect();
    selected = +document.getElementById("productSelect").value;
    renderProduct();
  });
  document.getElementById("productSelect").addEventListener("change", (e) => {
    selected = +e.target.value;
    syncChips();
    renderProduct();
  });

  const chips = document.getElementById("productChips");
  chips.innerHTML = DATA.products
    .map((p, i) => {
      const miss = !p.hasCpi || !p.hasPpi ? " incomplete" : "";
      const on = i === selected ? " active" : "";
      return `<button type="button" class="chip${on}${miss}" data-idx="${i}">${niceName(p.name)}</button>`;
    })
    .join("");
  chips.addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    selected = +btn.dataset.idx;
    document.getElementById("catFilter").value = "Бүгд";
    fillProductSelect();
    document.getElementById("productSelect").value = String(selected);
    chips.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", +c.dataset.idx === selected));
    renderProduct();
  });

  document.querySelectorAll("#allTable thead th[data-sort]").forEach((th) => {
    th.addEventListener("click", () => {
      const key = th.dataset.sort;
      if (sortKey === key) sortDir *= -1;
      else {
        sortKey = key;
        sortDir = key === "name" || key === "category" ? 1 : -1;
      }
      renderTable();
    });
  });

  bindSearch();
  const hash = location.hash.replace("#", "");
  if (["overview", "product", "trend", "table"].includes(hash)) setTab(hash);
}

async function loadData() {
  if (window.PRICE_DATA) return window.PRICE_DATA;
  const res = await fetch("data/prices.json");
  if (!res.ok) throw new Error("prices.json уншигдсангүй");
  return res.json();
}

async function init() {
  chartTheme();
  DATA = await loadData();
  rows = buildRows();
  document.getElementById("lastUpdated").textContent =
    `Сүүлийн сар: ${monthLabel(DATA.months[DATA.months.length - 1])}`;
  renderBriefing();
  renderKpis();
  bindUi();
  renderOverview();
  renderProduct();
  renderTrends();
  renderTable();
}

init().catch((err) => {
  document.getElementById("briefingText").textContent =
    "Өгөгдөл уншиж чадсангүй. Файлыг вэб серверээр нээнэ үү (GitHub Pages эсвэл python -m http.server).";
  console.error(err);
});
