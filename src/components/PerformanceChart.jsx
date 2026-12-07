import React, { useEffect, useRef, useState } from 'react';
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
} from 'chart.js';

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip);

const PERIODS = ['1Y', '3Y', '5Y', 'Max'];

/**
 * Bottom stats row — mirrors the EasyEquities / Google Finance style metric grid:
 * Open | High | Low | Mkt Cap | P/E | P/B | Dividend | Qtrly Div | 52-wk High | 52-wk Low
 */
function MarketMetricsRow({ metrics }) {
  const sym = metrics.currency === 'USD' ? '$' : 'R';

  function fmtPrice(v) {
    if (v == null) return '—';
    return `${sym}${Number(v).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  function fmtMktCap(m) {
    if (m == null) return '—';
    if (m >= 1000000) return `${sym}${(m / 1000000).toFixed(2)}T`;
    if (m >= 1000) return `${sym}${(m / 1000).toFixed(1)}B`;
    return `${sym}${m}M`;
  }
  function fmtRatio(v) {
    if (v == null) return '—';
    return Number(v).toFixed(2);
  }

  const stats = [
    { label: 'Open',       value: fmtPrice(metrics.priceOpen) },
    { label: 'High',       value: fmtPrice(metrics.week52High), sub: '52-wk', color: '#05ffa1' },
    { label: 'Low',        value: fmtPrice(metrics.week52Low),  sub: '52-wk', color: '#f87171' },
    { label: 'Mkt Cap',    value: fmtMktCap(metrics.marketCapMillions) },
    { label: 'P/E Ratio',  value: fmtRatio(metrics.peRatio), color: metrics.peRatio ? (metrics.peRatio > 25 ? '#fbbf24' : '#00f2fe') : undefined },
    { label: 'P/B Ratio',  value: fmtRatio(metrics.pbRatio) },
    { label: 'Dividend',   value: fmtPrice(metrics.dividendPerShare), sub: 'per share' },
    { label: 'Qtrly Div',  value: fmtPrice(metrics.qtrlyDivAmt), sub: 'per share' },
  ];

  return (
    <div
      className="px-5 py-3"
      style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}
    >
      <p className="text-[9px] font-mono text-slate-600 uppercase tracking-widest mb-2">Market Metrics</p>
      {metrics.note && (
        <p className="text-[10px] font-mono text-amber-400/70 mb-2">⚠ {metrics.note}</p>
      )}
      <div className="grid grid-cols-4 gap-x-4 gap-y-2.5">
        {stats.map(s => (
          <div key={s.label}>
            <p className="text-[9px] font-mono text-slate-500 uppercase tracking-widest leading-tight">{s.label}</p>
            {s.sub && <p className="text-[8px] font-mono text-slate-600 leading-tight">{s.sub}</p>}
            <p
              className="text-sm font-bold font-mono mt-0.5"
              style={{ color: s.color || '#94a3b8' }}
            >
              {s.value}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Build a synthetic indexed growth series (base = 100) from yearlyReturns data.
 * Returns array of { label, value } where label is the year string.
 */
function buildSeries(yearlyReturns, period) {
  if (!yearlyReturns || yearlyReturns.length === 0) return [];

  const sorted = [...yearlyReturns].sort((a, b) => a.year - b.year);
  const currentYear = new Date().getFullYear();

  let slice;
  if (period === '1Y') {
    slice = sorted.filter(d => d.year >= currentYear - 1);
    if (slice.length === 0) slice = sorted.slice(-1);
  } else if (period === '3Y') {
    slice = sorted.filter(d => d.year >= currentYear - 3);
    if (slice.length === 0) slice = sorted.slice(-3);
  } else if (period === '5Y') {
    slice = sorted.filter(d => d.year >= currentYear - 5);
    if (slice.length === 0) slice = sorted.slice(-5);
  } else {
    slice = sorted; // Max
  }

  if (slice.length === 0) return [];

  // Build cumulative indexed series starting at 100
  const points = [];
  let value = 100;
  // Prepend a "start" point before the first year
  const startYear = slice[0].year - 1;
  points.push({ label: String(startYear), value: 100 });

  for (const d of slice) {
    value = value * (1 + d.return / 100);
    points.push({ label: String(d.year), value: parseFloat(value.toFixed(2)) });
  }

  return points;
}

export default function PerformanceChart({ etf }) {
  const [period, setPeriod] = useState('5Y');
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  const yearlyReturns = etf.yearlyReturns || [];
  const hasData = yearlyReturns.length > 0;

  const series = buildSeries(yearlyReturns, period);

  // Computed stats
  const startVal = series[0]?.value ?? 100;
  const endVal = series[series.length - 1]?.value ?? 100;
  const totalGain = ((endVal - startVal) / startVal) * 100;
  const isPositive = totalGain >= 0;

  useEffect(() => {
    if (!canvasRef.current || series.length < 2) return;
    if (chartRef.current) chartRef.current.destroy();

    const labels = series.map(p => p.label);
    const data = series.map(p => p.value);

    const gainColor = isPositive ? '#05ffa1' : '#f87171';
    const gainColorFaint = isPositive ? 'rgba(5,255,161,0.15)' : 'rgba(248,113,113,0.15)';

    const ctx = canvasRef.current.getContext('2d');
    // Gradient fill
    const gradient = ctx.createLinearGradient(0, 0, 0, 220);
    gradient.addColorStop(0, isPositive ? 'rgba(5,255,161,0.35)' : 'rgba(248,113,113,0.35)');
    gradient.addColorStop(1, 'rgba(6,8,14,0)');

    chartRef.current = new Chart(canvasRef.current, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          data,
          borderColor: gainColor,
          borderWidth: 2.5,
          backgroundColor: gradient,
          fill: true,
          tension: 0.4,
          pointRadius: 4,
          pointHoverRadius: 7,
          pointBackgroundColor: gainColor,
          pointBorderColor: '#06080e',
          pointBorderWidth: 2,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          intersect: false,
          mode: 'index',
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(10,13,20,0.95)',
            borderColor: gainColor,
            borderWidth: 1,
            titleColor: '#94a3b8',
            bodyColor: gainColor,
            titleFont: { family: 'JetBrains Mono', size: 11 },
            bodyFont: { family: 'JetBrains Mono', size: 13, weight: 'bold' },
            padding: 10,
            callbacks: {
              title: items => `Year: ${items[0].label}`,
              label: item => {
                const val = item.raw;
                const pct = ((val - 100) / 100 * 100).toFixed(1);
                return ` Index: ${val.toFixed(1)}  (${pct > 0 ? '+' : ''}${pct}%)`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
            ticks: {
              color: '#475569',
              font: { family: 'JetBrains Mono', size: 10 },
              maxRotation: 0,
            },
          },
          y: {
            position: 'right',
            grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
            ticks: {
              color: '#475569',
              font: { family: 'JetBrains Mono', size: 10 },
              callback: val => val.toFixed(0),
            },
          },
        },
        animation: { duration: 500, easing: 'easeInOutQuart' },
      },
    });

    return () => chartRef.current?.destroy();
  }, [series, isPositive]);

  if (!hasData) {
    return (
      <div
        className="rounded-xl overflow-hidden"
        style={{ background: 'rgba(10,13,20,0.7)', border: '1px solid rgba(255,255,255,0.07)' }}
      >
        <div className="p-6 text-center">
          <p className="text-xs font-mono text-slate-600 uppercase tracking-widest">Performance Chart</p>
          <p className="text-sm text-slate-500 mt-2">
            Insufficient track record — chart data unavailable for{' '}
            <span className="text-cyan-400 font-mono">{etf.ticker}</span>.
          </p>
        </div>
        {etf.marketMetrics && (
          <MarketMetricsRow metrics={etf.marketMetrics} />
        )}
      </div>
    );
  }

  const annualReturns = yearlyReturns.filter(d => {
    if (period === '1Y') return d.year >= new Date().getFullYear() - 1;
    if (period === '3Y') return d.year >= new Date().getFullYear() - 3;
    if (period === '5Y') return d.year >= new Date().getFullYear() - 5;
    return true;
  });

  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{ background: 'rgba(10,13,20,0.7)', border: '1px solid rgba(0,242,254,0.12)' }}
    >
      {/* Header row */}
      <div className="flex items-center justify-between px-5 pt-4 pb-2">
        <div>
          <p className="text-[9px] font-mono text-slate-500 uppercase tracking-widest mb-0.5">
            Growth Index (Base 100)
          </p>
          <div className="flex items-baseline gap-3">
            <span className="text-2xl font-bold font-mono" style={{ color: isPositive ? '#05ffa1' : '#f87171' }}>
              {endVal.toFixed(1)}
            </span>
            <span
              className="text-sm font-mono font-bold px-2 py-0.5 rounded-md"
              style={{
                background: isPositive ? 'rgba(5,255,161,0.15)' : 'rgba(248,113,113,0.15)',
                color: isPositive ? '#05ffa1' : '#f87171',
              }}
            >
              {isPositive ? '▲' : '▼'} {Math.abs(totalGain).toFixed(1)}% all time
            </span>
          </div>
        </div>

        {/* Period toggles */}
        <div className="flex gap-1">
          {PERIODS.map(p => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className="px-2.5 py-1 text-[11px] font-mono rounded-md transition-all"
              style={
                period === p
                  ? { background: 'rgba(0,242,254,0.2)', color: '#00f2fe', border: '1px solid rgba(0,242,254,0.4)' }
                  : { background: 'transparent', color: '#475569', border: '1px solid rgba(255,255,255,0.08)' }
              }
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Chart canvas */}
      <div style={{ height: 220, padding: '0 16px 8px' }}>
        {series.length >= 2 ? (
          <canvas ref={canvasRef} />
        ) : (
          <div className="h-full flex items-center justify-center">
            <p className="text-xs text-slate-600 font-mono">Not enough data for this period</p>
          </div>
        )}
      </div>

      {/* Year-by-year returns bar row */}
      {annualReturns.length > 0 && (
        <div
          className="px-5 py-3"
          style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}
        >
          <p className="text-[9px] font-mono text-slate-600 uppercase tracking-widest mb-2">Annual Returns</p>
          <div className="flex gap-1.5 flex-wrap">
            {annualReturns.map(d => {
              const pos = d.return >= 0;
              return (
                <div
                  key={d.year}
                  className="flex flex-col items-center rounded-md px-2 py-1.5 min-w-[42px]"
                  style={{
                    background: pos ? 'rgba(5,255,161,0.08)' : 'rgba(248,113,113,0.08)',
                    border: `1px solid ${pos ? 'rgba(5,255,161,0.2)' : 'rgba(248,113,113,0.2)'}`,
                  }}
                >
                  <span className="text-[9px] font-mono text-slate-500">{d.year}</span>
                  <span
                    className="text-xs font-bold font-mono"
                    style={{ color: pos ? '#05ffa1' : '#f87171' }}
                  >
                    {pos ? '+' : ''}{d.return.toFixed(1)}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Market metrics bottom stats row */}
      {etf.marketMetrics && (
        <MarketMetricsRow metrics={etf.marketMetrics} />
      )}
    </div>
  );
}
