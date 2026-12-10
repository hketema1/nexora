import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import { currentMonth, monthLabel } from './budget-utils.js';
import { Icon } from './components/common.jsx';
import Dashboard from './components/Dashboard.jsx';
import Budgets from './components/Budgets.jsx';
import Transactions from './components/Transactions.jsx';
import Receipts from './components/Receipts.jsx';
import SignIn from './components/SignIn.jsx';

const VIEWS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'chart', title: 'Spending dashboard' },
  { id: 'transactions', label: 'Transactions', icon: 'list', title: 'Transactions' },
  { id: 'budgets', label: 'Budgets', icon: 'wallet', title: 'Monthly budgets' },
  { id: 'receipts', label: 'Scan receipt', icon: 'receipt', title: 'Scan a receipt' },
];

const SERVICES = [
  ['signIn', 'Entra External ID'],
  ['database', 'Cosmos DB'],
  ['receiptStorage', 'Blob Storage'],
  ['receiptAI', 'Document Intelligence'],
  ['plaid', 'Plaid Sandbox'],
];

const TEAM = ['Yerenmy Zelaya', 'Hawareyawe Ketema', 'Abdullah Shirzoi', 'Ehimhen Okojie'];

// `auth` comes from initAuth() in auth.js (see main.jsx):
//   { configured, account, error }. No account means nobody is signed in.
export default function App({ auth = { configured: false, account: null, error: null }, onSignIn, onRegister, onSignOut }) {
  if (!auth.account) {
    return <SignIn configured={auth.configured} error={auth.error} onSignIn={onSignIn} onRegister={onRegister} />;
  }
  return <Workspace account={auth.account} onSignOut={onSignOut} />;
}

function initials(name) {
  const letters = (name || '').split('@')[0].split(/[^A-Za-z0-9]+/).filter(Boolean).map((part) => part[0]);
  return (letters.slice(0, 2).join('') || 'NX').toUpperCase();
}

function Workspace({ account, onSignOut }) {
  const [view, setView] = useState('dashboard');
  const [month, setMonth] = useState(currentMonth);
  const [health, setHealth] = useState(null);
  const [profile, setProfile] = useState(null);
  const email = (profile && profile.email) || account.username || '';

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth({ status: 'down' }));
    // Creates this user's profile on their first sign-in.
    api.me().then(setProfile).catch(() => setProfile(null));
  }, []);

  const current = VIEWS.find((v) => v.id === view);
  const goTo = (id) => { setView(id); window.scrollTo(0, 0); };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">N</span><span>NEXORA<span className="brand-dot">.</span></span></div>
        <p className="sidebar-label">WORKSPACE</p>
        <nav aria-label="Main">
          {VIEWS.map((v) => (
            <button key={v.id} className={'nav-item' + (v.id === view ? ' active' : '')}
              aria-current={v.id === view ? 'page' : undefined} onClick={() => goTo(v.id)}>
              <Icon name={v.icon} size={19} /> {v.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="env-dot" data-down={health && health.status !== 'ok'} />
          {health && health.status === 'ok' ? `AZURE API v${health.apiVersion}` : health ? 'API UNREACHABLE' : 'CONNECTING…'}
          {health && health.services && (
            <ul className="service-list">
              {SERVICES.map(([key, label]) => (
                <li key={key} data-on={health.services[key]}>{label}</li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <span>Personal finance <span className="breadcrumb">/ {current.label}</span></span>
          <div className="topbar-right"><span className="prototype-label" title="Signed in as">{email}</span><span className="avatar" aria-hidden="true">{initials(email || account.name)}</span><button type="button" className="nx-demo-logout" onClick={onSignOut}>Sign out</button></div>
        </header>

        <nav className="mobile-nav" aria-label="Main (mobile)">
          {VIEWS.map((v) => (
            <button key={v.id} className={v.id === view ? 'active' : ''} onClick={() => goTo(v.id)}>{v.label}</button>
          ))}
        </nav>

        <main className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" /> FINANCIAL CLARITY STARTS HERE</div>
              <h1>{current.title}<span className="accent">.</span></h1>
              <p className="muted">{monthLabel(month)}</p>
            </div>
            {view !== 'receipts' && (
              <label className="month-picker">
                <Icon name="calendar" size={18} />
                <input aria-label="Choose month" type="month" value={month}
                  onChange={(event) => event.target.value && setMonth(event.target.value)} />
              </label>
            )}
          </div>

          <div className="prototype-warning" role="note">
            <Icon name="shield" size={19} />
            <span><strong>Your private workspace:</strong> only you can see the budgets, transactions and receipts in this account. Bank data comes from Plaid's test bank; do not enter real financial information.</span>
          </div>

          {view === 'dashboard' && <Dashboard month={month} goTo={goTo} />}
          {view === 'transactions' && <Transactions month={month} />}
          {view === 'budgets' && <Budgets month={month} />}
          {view === 'receipts' && <Receipts goTo={goTo} />}

          <footer>
            © NEXORA · INST347 Cloud Computing · {TEAM.join(' · ')}
          </footer>
        </main>
      </div>
    </div>
  );
}
