import React, { useState } from 'react';
import { api } from '../api.js';
import { budgetShare, dollarsToCents, formatMoney, monthLabel, summarizeBudgets } from '../budget-utils.js';
import { CategoryIcon, CategorySelect, Icon, useLoad } from './common.jsx';

export default function Budgets({ month }) {
  const budgets = useLoad(() => api.budgets(month), [month]);
  const [category, setCategory] = useState('Groceries');
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setFormError('');
    setNotice('');
    const limitCents = dollarsToCents(amount);
    if (limitCents === null) {
      setFormError('Enter an amount above $0 with no more than two decimal places.');
      return;
    }
    setSaving(true);
    try {
      await api.saveBudget({ month, category, limitCents });
      setAmount('');
      setNotice(category + ' budget saved.');
      budgets.reload();
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(budget) {
    if (!window.confirm('Delete the ' + budget.category + ' budget for ' + monthLabel(month) + '?')) return;
    try {
      await api.deleteBudget(budget.id);
      budgets.reload();
    } catch (error) {
      setFormError(error.message);
    }
  }

  const list = budgets.data || [];
  const { totalCents } = summarizeBudgets(list);
  const ordered = [...list].sort((a, b) => b.limitCents - a.limitCents);

  return (
    <div className="workspace-grid">
      <section className="panel allocations" aria-labelledby="allocation-heading">
        <div className="panel-top">
          <div><div className="section-kicker">YOUR PLAN · {formatMoney(totalCents)}</div><h2 id="allocation-heading">Budget allocations</h2></div>
          <button className="refresh-btn" onClick={budgets.reload} aria-label="Refresh budgets" title="Refresh"><Icon name="refresh" size={19}/></button>
        </div>
        <p className="panel-description">How your planned amounts for {monthLabel(month)} are divided.</p>

        {budgets.error && <div className="alert error" role="alert">{budgets.error}</div>}
        {budgets.loading && !budgets.data ? <div className="empty-state" role="status">Loading budgets…</div>
          : !budgets.error && ordered.length === 0
            ? <div className="empty-state">
                <div className="empty-icon"><Icon name="wallet" size={27}/></div>
                <strong>No budgets yet</strong>
                <span>Start by adding a category for {monthLabel(month)}.</span>
              </div>
            : <div className="budget-list">
                {ordered.map((budget) => {
                  const share = budgetShare(budget.limitCents, totalCents);
                  return (
                    <div className="budget-row" key={budget.id}>
                      <CategoryIcon category={budget.category} />
                      <div className="category-detail">
                        <div className="budget-title-row"><strong>{budget.category}</strong><span>{formatMoney(budget.limitCents)}</span></div>
                        <div className="progress-track"><div className="progress-fill" style={{ width: share + '%' }}/></div>
                        <div className="budget-percentage">{share}% of your monthly plan</div>
                      </div>
                      <button className="icon-btn" onClick={() => remove(budget)} aria-label={'Delete ' + budget.category + ' budget'}><Icon name="trash" size={17}/></button>
                    </div>
                  );
                })}
              </div>}
      </section>

      <section className="panel new-budget" aria-labelledby="new-budget-heading">
        <div className="section-kicker">BUILD YOUR PLAN</div>
        <h2 id="new-budget-heading">Set a budget</h2>
        <p className="panel-description">Pick a category and a monthly limit. Setting it again replaces the old limit.</p>
        <form onSubmit={handleSubmit}>
          <label className="field"><span>Category</span>
            <CategorySelect value={category} onChange={setCategory} disabled={saving} />
          </label>
          <label className="field"><span>Monthly limit</span>
            <div className="money-input"><span className="dollar-sign">$</span>
              <input value={amount} onChange={(event) => setAmount(event.target.value)}
                placeholder="0.00" inputMode="decimal" required disabled={saving} aria-label="Monthly limit in dollars" />
              <span className="currency">USD</span>
            </div>
          </label>
          <div className="period-note"><Icon name="calendar" size={16}/> Saving to <strong>{monthLabel(month)}</strong></div>
          {formError && <div className="alert error" role="alert">{formError}</div>}
          {notice && <div className="alert success" role="status">{notice}</div>}
          <button className="submit-btn" disabled={saving} type="submit">
            <Icon name="plus" size={19}/> {saving ? 'Saving…' : 'Save budget'} <span><Icon name="arrow" size={17}/></span>
          </button>
        </form>
        <div className="form-tip"><span className="tip-icon">✦</span><span>Budgets are stored in Azure Cosmos DB. You get an alert when a category reaches 80% of its limit.</span></div>
      </section>
    </div>
  );
}
