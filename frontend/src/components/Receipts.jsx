import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { centsToDollars, dollarsToCents, formatMoney, today } from '../budget-utils.js';
import { CategorySelect, Icon } from './common.jsx';

const ACCEPTED = ['image/jpeg', 'image/png', 'application/pdf'];
const MAX_BYTES = 4 * 1024 * 1024;

// Upload -> AI reads it -> user checks and fixes the fields -> save as a transaction.
export default function Receipts({ goTo }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [step, setStep] = useState('choose'); // choose | reading | review | saved
  const [result, setResult] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(null);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  function choose(event) {
    const picked = event.target.files[0];
    setError('');
    if (!picked) return;
    if (!ACCEPTED.includes(picked.type)) return setError('Choose a JPEG, PNG or PDF file.');
    if (picked.size > MAX_BYTES) return setError('The file must be 4 MB or smaller.');
    setFile(picked);
    setPreview(picked.type.startsWith('image/') ? URL.createObjectURL(picked) : '');
  }

  async function upload() {
    setStep('reading');
    setError('');
    try {
      const response = await api.uploadReceipt(file);
      const x = response.extracted || {};
      setResult(response);
      setForm({
        merchant: x.merchant || '',
        amount: centsToDollars(x.amountCents),
        date: x.date || today(),
        category: x.category || 'Other',
      });
      setStep('review');
    } catch (err) {
      setError(err.message);
      setStep('choose');
    }
  }

  async function save(event) {
    event.preventDefault();
    setError('');
    const amountCents = dollarsToCents(form.amount);
    if (amountCents === null) return setError('Enter an amount above $0 with no more than two decimal places.');
    try {
      const txn = await api.addTransaction({
        date: form.date, merchant: form.merchant, amountCents, category: form.category, receiptBlob: result.blobName,
      });
      setSaved(txn);
      setStep('saved');
    } catch (err) {
      setError(err.message);
    }
  }

  function reset() {
    setFile(null);
    setPreview('');
    setResult(null);
    setForm(null);
    setSaved(null);
    setError('');
    setStep('choose');
  }

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  return (
    <div className="workspace-grid">
      <section className="panel" aria-labelledby="upload-heading">
        <div className="section-kicker">STEP 1</div>
        <h2 id="upload-heading">Upload a receipt</h2>
        <p className="panel-description">The image is stored in Azure Blob Storage and read by Azure AI Document Intelligence.</p>
        <label className="dropzone">
          <Icon name="upload" size={28}/>
          <strong>{file ? file.name : 'Choose a receipt photo or PDF'}</strong>
          <span>JPEG, PNG or PDF · up to 4 MB</span>
          <input type="file" accept={ACCEPTED.join(',')} onChange={choose} disabled={step === 'reading' || step === 'review'} />
        </label>
        {preview && <img className="receipt-preview" src={preview} alt="Selected receipt" />}
        {error && step === 'choose' && <div className="alert error" role="alert">{error}</div>}
        {step === 'choose' && (
          <button className="submit-btn" disabled={!file} onClick={upload}><Icon name="receipt" size={19}/> Read receipt</button>
        )}
        {step === 'reading' && <div className="alert" role="status">Uploading and reading your receipt… this takes a few seconds.</div>}
      </section>

      <section className="panel" aria-labelledby="review-heading">
        <div className="section-kicker">STEP 2</div>
        <h2 id="review-heading">Check and save</h2>
        {step === 'saved' ? (
          <>
            <div className="alert success" role="status">
              Saved {saved.merchant} · {formatMoney(saved.amountCents)} to {saved.category}.
            </div>
            <div className="button-row">
              <button className="ghost-btn" onClick={reset}>Scan another</button>
              <button className="ghost-btn" onClick={() => goTo('transactions')}>See transactions →</button>
            </div>
          </>
        ) : step !== 'review' ? (
          <p className="panel-description">After the upload, the store name, total, date and a suggested category appear here. Fix anything that is wrong before saving.</p>
        ) : (
          <form onSubmit={save} className="compact-form">
            {result.warning
              ? <div className="alert warning" role="status">{result.warning}</div>
              : <div className="alert success" role="status">
                  Read by AI{result.extracted && result.extracted.confidence != null ? ` (${result.extracted.confidence}% confident)` : ''}. Please check the details.
                </div>}
            <label className="field"><span>Store</span><input value={form.merchant} onChange={(e) => set('merchant')(e.target.value)} maxLength={120} required /></label>
            <label className="field"><span>Total ($)</span><input value={form.amount} onChange={(e) => set('amount')(e.target.value)} inputMode="decimal" placeholder="0.00" required /></label>
            <label className="field"><span>Date</span><input type="date" value={form.date} onChange={(e) => set('date')(e.target.value)} required /></label>
            <label className="field"><span>Category</span><CategorySelect value={form.category} onChange={set('category')} /></label>
            {error && <div className="alert error" role="alert">{error}</div>}
            <div className="button-row">
              <button type="button" className="ghost-btn" onClick={reset}>Cancel</button>
              <button type="submit" className="submit-btn"><Icon name="plus" size={19}/> Save transaction</button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
