import React, { useState } from 'react';
import { api } from '../api.js';
import { dollarsToCents, formatMoney, monthLabel, shortDate, today } from '../budget-utils.js';
import { CategoryIcon, CategorySelect, Icon, useLoad } from './common.jsx';

const SOURCE_LABELS = { plaid: 'Bank (Plaid)', receipt: 'Receipt', manual: 'Manual' };

export default function Transactions({ month }) {
  const transactions = useLoad(() => api.transactions(month), [month]);
  const plaid = useLoad(() => api.plaidStatus(), []);
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  async function importFromBank() {
    setImporting(true);
    setMessage({ type: '', text: '' });
    try {
      const result = await api.plaidImport();
      setMessage({ type: 'success', text: `Imported ${result.imported} transaction(s) from Plaid Sandbox` +
        (result.skipped ? ` (${result.skipped} income/transfers skipped).` : '.') });
      transactions.reload();
      plaid.reload();
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setImporting(false);
    }
  }

  async function changeCategory(txn, category) {
    try {
      await api.recategorize(txn.id, category);
      transactions.reload();
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    }
  }

  async function remove(txn) {
    if (!window.confirm('Delete ' + txn.merchant + ' (' + formatMoney(txn.amountCents) + ')?')) return;
    try {
      await api.deleteTransaction(txn.id);
      transactions.reload();
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    }
  }

  async function openReceipt(txn) {
    // Open the tab right away (browsers block tabs opened after a wait),
    // then show the receipt in it once it has downloaded.
    const tab = window.open('', '_blank');
    try {
      const url = await api.receiptObjectUrl(txn.receiptBlob);
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      if (tab) tab.close();
      setMessage({ type: 'error', text: error.message });
    }
  }

  const list = transactions.data || [];
  const total = list.reduce((sum, t) => sum + t.amountCents, 0);

  return (
    <>
      <div className="workspace-grid">
        <section className="panel" aria-labelledby="bank-heading">
          <div className="section-kicker">AUTOMATIC IMPORT</div>
          <h2 id="bank-heading">Bank transactions</h2>
          <p className="panel-description">
            Pull sample transactions from a test bank through Plaid Sandbox. No real bank account is used.
            New transactions are also pulled automatically every day.
          </p>
          <button className="submit-btn" onClick={importFromBank} disabled={importing || (plaid.data && !plaid.data.configured)}>
            <Icon name="bank" size={19}/> {importing ? 'Importing… (can take ~20s the first time)' : 'Import from bank'}
          </button>
          {plaid.data && !plaid.data.configured && <p className="fine-print">Plaid is not set up on the API yet (PLAID_CLIENT_ID / PLAID_SECRET).</p>}
          {plaid.data && plaid.data.lastSyncAt && <p className="fine-print">Last sync: {new Date(plaid.data.lastSyncAt).toLocaleString()}</p>}
          {message.text && <div className={'alert ' + message.type} role="status">{message.text}</div>}
        </section>
        <AddTransaction month={month} onSaved={transactions.reload} />
      </div>

      <section className="panel table-panel" aria-labelledby="txn-heading">
        <div className="panel-top">
          <div><div className="section-kicker">{list.length} TRANSACTIONS · {formatMoney(total)}</div><h2 id="txn-heading">{monthLabel(month)}</h2></div>
          <button className="refresh-btn" onClick={transactions.reload} aria-label="Refresh transactions" title="Refresh"><Icon name="refresh" size={19}/></button>
        </div>
        {transactions.error && <div className="alert error" role="alert">{transactions.error}</div>}
        {transactions.loading && !transactions.data ? <div className="empty-state" role="status">Loading transactions…</div>
          : !transactions.error && list.length === 0
            ? <div className="empty-state"><div className="empty-icon"><Icon name="list" size={27}/></div><strong>No transactions this month</strong><span>Import from the bank, scan a receipt or add one by hand.</span></div>
            : <div className="table-scroll">
                <table className="txn-table">
                  <thead><tr><th>Date</th><th>Merchant</th><th>Category</th><th>Source</th><th className="num">Amount</th><th /></tr></thead>
                  <tbody>
                    {list.map((t) => (
                      <tr key={t.id}>
                        <td>{shortDate(t.date)}</td>
                        <td><div className="merchant"><CategoryIcon category={t.category} />{t.merchant}</div></td>
                        <td><CategorySelect value={t.category} onChange={(c) => changeCategory(t, c)} label={'Category for ' + t.merchant} /></td>
                        <td>
                          <span className={'badge ' + t.source}>{SOURCE_LABELS[t.source] || t.source}</span>
                          {t.receiptBlob && <button className="link-btn" onClick={() => openReceipt(t)}>view</button>}
                        </td>
                        <td className="num">{formatMoney(t.amountCents)}</td>
                        <td><button className="icon-btn" onClick={() => remove(t)} aria-label={'Delete ' + t.merchant}><Icon name="trash" size={16}/></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>}
      </section>
    </>
  );
}

function AddTransaction({ month, onSaved }) {
  const defaultDate = today().startsWith(month) ? today() : month + '-01';
  const [form, setForm] = useState({ date: defaultDate, merchant: '', amount: '', category: 'Groceries' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  async function submit(event) {
    event.preventDefault();
    setError('');
    const amountCents = dollarsToCents(form.amount);
    if (amountCents === null) return setError('Enter an amount above $0 with no more than two decimal places.');
    setSaving(true);
    try {
      await api.addTransaction({ date: form.date, merchant: form.merchant, amountCents, category: form.category });
      setForm((f) => ({ ...f, merchant: '', amount: '' }));
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="manual-heading">
      <div className="section-kicker">MANUAL ENTRY</div>
      <h2 id="manual-heading">Add a transaction</h2>
      <form onSubmit={submit} className="compact-form">
        <label className="field"><span>Date</span><input type="date" value={form.date} onChange={(e) => set('date')(e.target.value)} required /></label>
        <label className="field"><span>Merchant</span><input value={form.merchant} onChange={(e) => set('merchant')(e.target.value)} placeholder="e.g. Giant" maxLength={120} required /></label>
        <label className="field"><span>Amount ($)</span><input value={form.amount} onChange={(e) => set('amount')(e.target.value)} placeholder="0.00" inputMode="decimal" required /></label>
        <label className="field"><span>Category</span><CategorySelect value={form.category} onChange={set('category')} /></label>
        {error && <div className="alert error" role="alert">{error}</div>}
        <button className="submit-btn" disabled={saving} type="submit"><Icon name="plus" size={19}/> {saving ? 'Saving…' : 'Add transaction'}</button>
      </form>
    </section>
  );
}
