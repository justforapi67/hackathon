import { formatAxisTime } from "../i18n.js";

const activeCharts = new Set();

export function destroyAllCharts() {
  for (const chart of activeCharts) {
    try { chart.destroy(); } catch {}
  }
  activeCharts.clear();
}

function getCssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function escapeXml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderSvgFallbackChart(
  canvas,
  { points, range, datasets, suggestedMin, suggestedMax, unit = "" }
) {
  const host = canvas.parentElement;
  if (!host || !points.length) return null;

  const width = Math.max(300, Math.round(host.clientWidth || 640));
  const height = Math.max(180, Math.round(host.clientHeight || 260));
  const padL = 48;
  const padR = 16;
  const padT = datasets.length > 1 ? 30 : 14;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const gridColor = getCssVar("--chart-grid", "#E6DFD2");
  const tickColor = getCssVar("--chart-tick", "#6C756E");
  const textColor = getCssVar("--ink", "#1D2420");

  const vals = [];
  for (const ds of datasets) {
    for (const p of points) {
      const v = p[ds.key];
      if (typeof v === "number" && Number.isFinite(v)) vals.push(v);
    }
  }
  if (!vals.length) return null;

  let minV = suggestedMin !== undefined ? Math.min(suggestedMin, ...vals) : Math.min(...vals);
  let maxV = suggestedMax !== undefined ? Math.max(suggestedMax, ...vals) : Math.max(...vals);
  if (minV === maxV) {
    minV -= 1;
    maxV += 1;
  }

  const xAt = (i) => (points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW);
  const yAt = (v) => padT + ((maxV - v) / (maxV - minV)) * plotH;

  const gridLines = [0, 0.5, 1]
    .map((f) => {
      const val = minV + (maxV - minV) * (1 - f);
      const y = (padT + f * plotH).toFixed(1);
      return `<line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="${gridColor}" stroke-width="1"/>
        <text x="${padL - 8}" y="${Number(y) + 4}" text-anchor="end" fill="${tickColor}" font-size="11">${val.toFixed(1)}${escapeXml(unit)}</text>`;
    })
    .join("");

  const spanMs = points.length >= 2 ? points[points.length - 1].t - points[0].t : 0;
  const startLabel = escapeXml(formatAxisTime(points[0].t, range, spanMs));
  const endLabel = escapeXml(formatAxisTime(points[points.length - 1].t, range, spanMs));

  const seriesSvg = datasets
    .map((ds) => {
      const color = getCssVar(ds.colorVar, ds.fallbackColor || "#245940");
      const coords = [];
      points.forEach((p, i) => {
        const v = p[ds.key];
        if (typeof v === "number" && Number.isFinite(v)) {
          coords.push([xAt(i), yAt(v)]);
        }
      });
      if (!coords.length) return "";
      if (coords.length === 1) {
        return `<circle cx="${coords[0][0].toFixed(1)}" cy="${coords[0][1].toFixed(1)}" r="5" fill="${color}"/>`;
      }
      const d = coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
      return `<polyline fill="none" stroke="${color}" stroke-width="2.2" ${ds.dashed ? 'stroke-dasharray="5 4"' : ""} points="${d}"/>`;
    })
    .join("");

  const legendSvg =
    datasets.length > 1
      ? datasets
          .map((ds, idx) => {
            const color = getCssVar(ds.colorVar, ds.fallbackColor || "#245940");
            const lx = padL + idx * 140;
            return `<line x1="${lx}" y1="12" x2="${lx + 14}" y2="12" stroke="${color}" stroke-width="2.5"/>
              <text x="${lx + 20}" y="16" fill="${textColor}" font-size="11" font-weight="600">${escapeXml(ds.label)}</text>`;
          })
          .join("")
      : "";

  host.innerHTML = `<svg viewBox="0 0 ${width} ${height}" style="width:100%;height:100%;display:block;" role="img" aria-label="Sensor trend chart">
    ${legendSvg}
    ${gridLines}
    ${seriesSvg}
    <text x="${padL}" y="${height - 8}" text-anchor="start" fill="${tickColor}" font-size="11">${startLabel}</text>
    ${points.length > 1 ? `<text x="${width - padR}" y="${height - 8}" text-anchor="end" fill="${tickColor}" font-size="11">${endLabel}</text>` : ""}
  </svg>`;
  return null;
}

export function renderLineChart(
  canvas,
  { points, range, datasets, suggestedMin, suggestedMax, unit = "", dualAxis = null }
) {
  if (!canvas) return null;
  if (typeof window.Chart === "undefined") {
    return renderSvgFallbackChart(canvas, { points, range, datasets, suggestedMin, suggestedMax, unit });
  }

  const existing = window.Chart.getChart(canvas);
  if (existing) {
    try { existing.destroy(); } catch {}
    activeCharts.delete(existing);
  }

  const gridColor = getCssVar("--chart-grid", "#E6DFD2");
  const tickColor = getCssVar("--chart-tick", "#6C756E");
  const textColor = getCssVar("--ink", "#1D2420");
  const surfaceColor = getCssVar("--surface", "#FFFEFA");
  const borderColor = getCssVar("--border-strong", "#C9BFAE");

  const spanMs = points.length >= 2 ? points[points.length - 1].t - points[0].t : 0;
  const labels = points.map((p) => formatAxisTime(p.t, range, spanMs));

  const scales = {
    x: {
      grid: { display: false },
      ticks: {
        color: tickColor,
        maxRotation: 0,
        autoSkip: true,
        maxTicksLimit: 6,
        font: { size: 11 },
      },
    },
    y: {
      position: "left",
      suggestedMin,
      suggestedMax,
      grid: { color: gridColor },
      ticks: {
        color: tickColor,
        font: { size: 11 },
        callback: (val) => `${val}${unit}`,
      },
    },
  };

  if (dualAxis) {
    scales.y1 = {
      position: "right",
      suggestedMin: dualAxis.suggestedMin,
      suggestedMax: dualAxis.suggestedMax,
      grid: { drawOnChartArea: false },
      ticks: {
        color: tickColor,
        font: { size: 11 },
        callback: (val) => `${val}${dualAxis.unit || ""}`,
      },
    };
  }

  const chart = new window.Chart(canvas, {
    type: "line",
    data: {
      labels,
      datasets: datasets.map((ds) => ({
        label: ds.label,
        yAxisID: ds.yAxisID || "y",
        data: points.map((p) => (p[ds.key] !== null && p[ds.key] !== undefined ? p[ds.key] : null)),
        borderColor: getCssVar(ds.colorVar, ds.fallbackColor || "#245940"),
        backgroundColor: ds.fill
          ? getCssVar(ds.fillVar || "--chart-fill-accent", "rgba(36, 89, 64, 0.14)")
          : "transparent",
        borderWidth: 2.2,
        pointRadius: points.length === 1 ? 5 : points.length <= 24 ? 3 : 0,
        pointHoverRadius: 5,
        tension: 0.25,
        spanGaps: false,
        fill: Boolean(ds.fill),
        borderDash: ds.dashed ? [5, 4] : [],
      })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: {
          display: datasets.length > 1,
          position: "top",
          align: "start",
          labels: {
            color: textColor,
            boxWidth: 12,
            boxHeight: 3,
            padding: 14,
            font: { size: 12, weight: "600" },
          },
        },
        tooltip: {
          backgroundColor: surfaceColor,
          titleColor: textColor,
          bodyColor: textColor,
          borderColor,
          borderWidth: 1,
          padding: 10,
          callbacks: {
            label(ctx) {
              const v = ctx.parsed.y;
              const dsUnit = datasets[ctx.datasetIndex]?.unit ?? unit;
              if (v === null || v === undefined) return `${ctx.dataset.label}: —`;
              return `${ctx.dataset.label}: ${v}${dsUnit}`;
            },
          },
        },
      },
      scales,
    },
  });

  activeCharts.add(chart);
  return chart;
}
