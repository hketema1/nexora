import React, { useCallback, useEffect, useState } from 'react';

export const CATEGORIES = [
  { name: 'Housing', icon: '⌂', tone: 'violet' },
  { name: 'Groceries', icon: '◈', tone: 'mint' },
  { name: 'Dining', icon: '☕', tone: 'pink' },
  { name: 'Transportation', icon: '↗', tone: 'blue' },
  { name: 'Utilities', icon: '✦', tone: 'orange' },
  { name: 'Entertainment', icon: '♫', tone: 'purple' },
  { name: 'Shopping', icon: '◎', tone: 'sky' },
  { name: 'Subscriptions', icon: '▣', tone: 'sky' },
  { name: 'Health', icon: '✚', tone: 'green' },
  { name: 'Travel', icon: '✈', tone: 'blue' },
  { name: 'Savings', icon: '↥', tone: 'green' },
  { name: 'Other', icon: '••', tone: 'gray' },
];

export function categoryMeta(category) {
  return CATEGORIES.find((item) => item.name === category)
    || { name: category, icon: '◈', tone: 'gray' };
}

export function CategoryIcon({ category }) {
  const meta = categoryMeta(category);
  return <div className="category-icon" data-tone={meta.tone} aria-hidden="true">{meta.icon}</div>;
}

export function CategorySelect({ value, onChange, disabled, label = 'Category' }) {
  return (
    <select value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled} aria-label={label}>
      {CATEGORIES.map((item) => <option value={item.name} key={item.name}>{item.name}</option>)}
    </select>
  );
}

// Loads data and reloads whenever `deps` change or reload() is called.
export function useLoad(loader, deps) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let active = true;
    setState((s) => ({ ...s, loading: true, error: '' }));
    loader()
      .then((data) => active && setState({ data, error: '', loading: false }))
      .catch((error) => active && setState({ data: null, error: error.message, loading: false }));
    return () => { active = false; };
  }, [...deps, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { ...state, reload };
}

export function Icon({ name, size = 20 }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true };
  switch (name) {
    case 'wallet': return <svg {...common}><rect x="3" y="6" width="18" height="15" rx="3"/><path d="M3 10h18M6 6V4a2 2 0 0 1 2-2h10"/></svg>;
    case 'calendar': return <svg {...common}><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/></svg>;
    case 'plus': return <svg {...common}><path d="M12 5v14M5 12h14"/></svg>;
    case 'arrow': return <svg {...common}><path d="m5 12 14 0m-6-6 6 6-6 6"/></svg>;
    case 'shield': return <svg {...common}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg>;
    case 'refresh': return <svg {...common}><path d="M20 11a8 8 0 0 0-14-5L4 8m0-5v5h5M4 13a8 8 0 0 0 14 5l2-2m0 5v-5h-5"/></svg>;
    case 'chart': return <svg {...common}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>;
    case 'list': return <svg {...common}><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>;
    case 'receipt': return <svg {...common}><path d="M5 2v20l3-2 3 2 3-2 3 2 2-1.3V2l-2 1.3L14 2l-3 2-3-2-3 2Z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>;
    case 'bank': return <svg {...common}><path d="m3 9 9-6 9 6M5 9v9M9 9v9M15 9v9M19 9v9M3 21h18"/></svg>;
    case 'trash': return <svg {...common}><path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/></svg>;
    case 'upload': return <svg {...common}><path d="M12 16V4m-5 5 5-5 5 5M4 20h16"/></svg>;
    case 'bell': return <svg {...common}><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 21h4"/></svg>;
    default: return null;
  }
}
