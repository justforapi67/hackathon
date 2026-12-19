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

export function renderLineChart(
  canvas,
  { points, range, datasets, suggestedMin, suggestedMax, unit = "", dualAxis = null }
) {
  if (!canvas || typeof window.Chart === "undefined") return null;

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
        pointRadius: points.length <= 24 ? 3 : 0,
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
