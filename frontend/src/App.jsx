import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import { currentMonth, monthLabel } from './budget-utils.js';
import { Icon } from './components/common.jsx';
import Dashboard from './components/Dashboard.jsx';
import Budgets from './components/Budgets.jsx';
import Transactions from './components/Transactions.jsx';
import Receipts from './components/Receipts.jsx';
import SignIn from './components/SignIn.jsx';
import { hasDemoSession, startDemoSession, endDemoSession } from './demo-auth.mjs';

const VIEWS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'chart', title: 'Spending dashboard' },
  { id: 'transactions', label: 'Transactions', icon: 'list', title: 'Transactions' },
  { id: 'budgets', label: 'Budgets', icon: 'wallet', title: 'Monthly budgets' },
  { id: 'receipts', label: 'Scan receipt', icon: 'receipt', title: 'Scan a receipt' },
];

const SERVICES = [
  ['database', 'Cosmos DB'],
  ['receiptStorage', 'Blob Storage'],
  ['receiptAI', 'Document Intelligence'],
  ['plaid', 'Plaid Sandbox'],
];

const TEAM = ['Yerenmy Zelaya', 'Hawareyawe Ketema', 'Abdullah Shirzoi', 'Ehimhen Okojie'];

export default function App() {
  const [signedIn, setSignedIn] = useState(() => hasDemoSession());
  function signIn() { startDemoSession(); setSignedIn(true); window.scrollTo(0, 0); }
  function signOut() { endDemoSession(); setSignedIn(false); window.scrollTo(0, 0); }
  return signedIn ? <Workspace onSignOut={signOut} /> : <SignIn onSignIn={signIn} />;
}

function Workspace({ onSignOut }) {
  const [view, setView] = useState('dashboard');
  const [month, setMonth] = useState(currentMonth);
  const [health, setHealth] = useState(null);
  const [visits, setVisits] = useState(null);

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth({ status: 'down' }));
    // The instructor's counter: count one visit per browser session.
    const counted = sessionStorage.getItem('nexora-visit-counted');
    (counted ? api.visits() : api.countVisit())
      .then((data) => { setVisits(data.count); sessionStorage.setItem('nexora-visit-counted', '1'); })
      .catch(() => setVisits(null));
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
          {visits !== null && <p>{visits} dashboard visits</p>}
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <span>Personal finance <span className="breadcrumb">/ {current.label}</span></span>
          <div className="topbar-right"><span className="prototype-label">DEMO USER</span><span className="avatar">NX</span><button type="button" className="nx-demo-logout" onClick={onSignOut}>Sign out</button></div>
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
            <span><strong>Prototype:</strong> single demo user with sample data only. Bank data comes from Plaid's test bank; do not enter real financial information.</span>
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
