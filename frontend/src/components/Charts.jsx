import React from 'react';
import { categoryMeta } from './common.jsx';
import { formatMoney } from '../budget-utils.js';

// Simple SVG charts: no chart library needed.

const TONE_COLORS = {
  mint: '#27b9a3', violet: '#8b7dea', blue: '#5481df', orange: '#f4a36b', pink: '#e995b6',
  purple: '#9d7cde', sky: '#50b8dd', green: '#5bc58d', gray: '#9aa7bd',
};
export const colorFor = (category) => TONE_COLORS[categoryMeta(category).tone] || '#7089e9';

export function SpendingDonut({ categories, totalCents }) {
  const slices = categories.filter((c) => c.spentCents > 0);
  if (!slices.length) return <p className="chart-empty">No spending recorded this month.</p>;
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 160 160" className="donut" role="img" aria-label="Spending by category">
        <circle cx="80" cy="80" r={radius} fill="none" stroke="#edf1f7" strokeWidth="22" />
        {slices.map((c) => {
          const length = (c.spentCents / totalCents) * circumference;
          const dash = (
            <circle key={c.category} cx="80" cy="80" r={radius} fill="none" stroke={colorFor(c.category)}
              strokeWidth="22" strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={-offset} transform="rotate(-90 80 80)">
              <title>{c.category}: {formatMoney(c.spentCents)}</title>
            </circle>
          );
          offset += length;
          return dash;
        })}
        <text x="80" y="76" textAnchor="middle" className="donut-label">SPENT</text>
        <text x="80" y="96" textAnchor="middle" className="donut-value">{formatMoney(totalCents)}</text>
      </svg>
      <ul className="legend">
        {slices.map((c) => (
          <li key={c.category}>
            <span className="swatch" style={{ background: colorFor(c.category) }} />
            <span>{c.category}</span>
            <strong>{Math.round((c.spentCents / totalCents) * 100)}%</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SpendingOverTime({ daily: allDays, budgetCents, month }) {
  // For the current month, stop the line at today instead of running flat to day 31.
  const now = new Date();
  const thisMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
  const shown = month === thisMonth ? allDays.slice(0, now.getDate()) : allDays;
  const width = 560;
  const height = 200;
  const pad = { left: 8, right: 8, top: 14, bottom: 22 };
  const max = Math.max(budgetCents, ...shown.map((d) => d.cumulativeCents), 1);
  const x = (i) => pad.left + (i / Math.max(allDays.length - 1, 1)) * (width - pad.left - pad.right);
  const y = (cents) => pad.top + (1 - cents / max) * (height - pad.top - pad.bottom);
  const points = shown.map((d, i) => `${x(i)},${y(d.cumulativeCents)}`).join(' ');
  const area = `${x(0)},${y(0)} ${points} ${x(shown.length - 1)},${y(0)}`;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="line-chart" role="img" aria-label="Cumulative spending this month">
      <polygon points={area} fill="#7089e91c" />
      <polyline points={points} fill="none" stroke="#3658b5" strokeWidth="2.5" strokeLinejoin="round" />
      {budgetCents > 0 && (
        <g>
          <line x1={pad.left} x2={width - pad.right} y1={y(budgetCents)} y2={y(budgetCents)}
            stroke="#e05d57" strokeDasharray="6 5" strokeWidth="1.5" />
          <text x={width - pad.right} y={y(budgetCents) - 5} textAnchor="end" className="chart-note">
            Budget {formatMoney(budgetCents)}
          </text>
        </g>
      )}
      {[1, 10, 20, allDays.length].map((day) => (
        <text key={day} x={x(day - 1)} y={height - 5} textAnchor="middle" className="chart-axis">{day}</text>
      ))}
    </svg>
  );
}

export function MonthComparison({ categories }) {
  const rows = categories.filter((c) => c.spentCents || c.previousSpentCents).slice(0, 7);
  if (!rows.length) return <p className="chart-empty">Nothing to compare yet.</p>;
  const max = Math.max(...rows.flatMap((c) => [c.spentCents, c.previousSpentCents]), 1);
  return (
    <div className="compare">
      <div className="compare-legend"><span className="swatch now" /> This month <span className="swatch before" /> Last month</div>
      {rows.map((c) => (
        <div className="compare-row" key={c.category}>
          <span className="compare-name">{c.category}</span>
          <div className="compare-bars">
            <div className="bar now" style={{ width: (c.spentCents / max) * 100 + '%' }} title={formatMoney(c.spentCents)} />
            <div className="bar before" style={{ width: (c.previousSpentCents / max) * 100 + '%' }} title={formatMoney(c.previousSpentCents)} />
          </div>
          <span className="compare-value">{formatMoney(c.spentCents)}</span>
        </div>
      ))}
    </div>
  );
}
