import React, { useState } from 'react';
import { api } from '../api.js';
import { formatMoney, monthLabel, percentChange } from '../budget-utils.js';
import { CategoryIcon, Icon, useLoad } from './common.jsx';
import { MonthComparison, SpendingDonut, SpendingOverTime } from './Charts.jsx';

export default function Dashboard({ month, goTo }) {
  const summary = useLoad(() => api.summary(month), [month]);
  const lastCheck = useLoad(() => api.alerts(), []);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState('');

  async function runCheck() {
    setChecking(true);
    setCheckError('');
    try {
      await api.runAlerts();
      lastCheck.reload();
    } catch (error) {
      setCheckError(error.message);
    } finally {
      setChecking(false);
    }
  }

  if (summary.loading && !summary.data) return <div className="empty-state" role="status">Loading dashboard…</div>;
  if (summary.error) return <div className="alert error" role="alert">{summary.error}</div>;

  const s = summary.data;
  const change = percentChange(s.totalSpentCents, s.previousTotalSpentCents);
  const budgeted = s.categories.filter((c) => c.limitCents > 0);
  const flagged = s.categories.filter((c) => c.status === 'over' || c.status === 'warning');

  return (
    <>
      <section className="metrics" aria-label="Monthly summary">
        <div className="metric-card primary">
          <div className="metric-header"><span>SPENT IN {monthLabel(month).toUpperCase()}</span><span className="metric-symbol">↗</span></div>
          <div className="metric-amount">{formatMoney(s.totalSpentCents)}</div>
          <div className="metric-sub">
            {s.totalBudgetCents ? 'of ' + formatMoney(s.totalBudgetCents) + ' budgeted' : 'No budgets set for this month'} · {s.transactionCount} transactions
          </div>
          <div className="metric-decoration" aria-hidden="true" />
        </div>
        <div className="metric-card secondary">
          <div className="metric-header"><span>REMAINING</span><span className="tiny-icon"><Icon name="wallet" size={19}/></span></div>
          <div className={'metric-amount' + (s.remainingCents < 0 ? ' negative' : '')}>{formatMoney(s.remainingCents)}</div>
          <div className="metric-sub">{s.remainingCents < 0 ? 'Over your total budget' : 'Left to spend this month'}</div>
        </div>
        <div className="metric-card secondary">
          <div className="metric-header"><span>VS. LAST MONTH</span><span className="tiny-icon"><Icon name="chart" size={19}/></span></div>
          <div className="metric-amount">{change === null ? '—' : (change > 0 ? '+' : '') + change + '%'}</div>
          <div className="metric-sub">Last month: {formatMoney(s.previousTotalSpentCents)}</div>
        </div>
      </section>

      <section className="panel alerts-panel" aria-labelledby="alerts-heading">
        <div className="panel-top">
          <div><div className="section-kicker">BUDGET CHECK</div><h2 id="alerts-heading">Alerts</h2></div>
          <button className="ghost-btn" onClick={runCheck} disabled={checking}>
            <Icon name="bell" size={16}/> {checking ? 'Checking…' : 'Run check now'}
          </button>
        </div>
        {checkError && <div className="alert error" role="alert">{checkError}</div>}
        {flagged.length === 0
          ? <p className="panel-description">All categories are within budget.</p>
          : <ul className="alert-list">
              {flagged.map((c) => (
                <li key={c.category} className={c.status}>
                  <strong>{c.category}</strong>
                  {c.status === 'over'
                    ? ` is over budget by ${formatMoney(-c.remainingCents)} (${c.percentUsed}% used).`
                    : ` has used ${c.percentUsed}% of its budget, ${formatMoney(c.remainingCents)} left.`}
                </li>
              ))}
            </ul>}
        <p className="fine-print">
          {lastCheck.data && lastCheck.data.ranAt
            ? `Last automatic check: ${new Date(lastCheck.data.ranAt).toLocaleString()} (${lastCheck.data.trigger === 'schedule' ? 'daily timer' : 'manual'}), found ${lastCheck.data.alerts.length} alert(s).`
            : 'The scheduled budget check runs every day at 13:00 UTC.'}
        </p>
      </section>

      <div className="workspace-grid">
        <section className="panel" aria-labelledby="progress-heading">
          <div className="panel-top">
            <div><div className="section-kicker">THIS MONTH</div><h2 id="progress-heading">Spending vs. budget</h2></div>
            <button className="refresh-btn" onClick={summary.reload} aria-label="Refresh" title="Refresh"><Icon name="refresh" size={19}/></button>
          </div>
          {budgeted.length === 0
            ? <div className="empty-state">
                <div className="empty-icon"><Icon name="wallet" size={27}/></div>
                <strong>No budgets for {monthLabel(month)}</strong>
                <button className="link-btn" onClick={() => goTo('budgets')}>Set your first budget →</button>
              </div>
            : <div className="budget-list">
                {s.categories.map((c) => (
                  <div className="budget-row" key={c.category}>
                    <CategoryIcon category={c.category} />
                    <div className="category-detail">
                      <div className="budget-title-row">
                        <strong>{c.category}</strong>
                        <span>{formatMoney(c.spentCents)}{c.limitCents ? ' / ' + formatMoney(c.limitCents) : ''}</span>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill" data-status={c.status}
                          style={{ width: (c.limitCents ? Math.min(c.percentUsed, 100) : 100) + '%' }} />
                      </div>
                      <div className="budget-percentage">
                        {c.status === 'unbudgeted' ? 'No budget set for this category'
                          : c.status === 'over' ? `${formatMoney(-c.remainingCents)} over budget`
                          : `${formatMoney(c.remainingCents)} left · ${c.percentUsed}% used`}
                      </div>
                    </div>
                  </div>
                ))}
              </div>}
        </section>

        <section className="panel" aria-labelledby="category-heading">
          <div className="section-kicker">BREAKDOWN</div>
          <h2 id="category-heading">Spending by category</h2>
          <SpendingDonut categories={s.categories} totalCents={s.totalSpentCents} />
        </section>
      </div>

      <div className="workspace-grid charts-row">
        <section className="panel" aria-labelledby="time-heading">
          <div className="section-kicker">TREND</div>
          <h2 id="time-heading">Spending over time</h2>
          <p className="panel-description">Running total for {monthLabel(month)}.</p>
          <SpendingOverTime daily={s.daily} budgetCents={s.totalBudgetCents} month={month} />
        </section>
        <section className="panel" aria-labelledby="compare-heading">
          <div className="section-kicker">COMPARISON</div>
          <h2 id="compare-heading">This month vs. last month</h2>
          <MonthComparison categories={s.categories} />
        </section>
      </div>
    </>
  );
}
