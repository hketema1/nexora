import React, { useState } from 'react';
import './SignIn.css';

// The landing page. "Sign in" and "Create account" go to NEXORA's secure
// sign-in page (Microsoft Entra External ID), which checks passwords and
// verifies new emails. NEXORA itself never sees a password.
export default function SignIn({ configured, error, onSignIn, onRegister }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');

  async function go(action) {
    setBusy(true);
    setFailed('');
    try {
      await action(); // leaves the page on success
    } catch (e) {
      setFailed(e.message || 'Could not open the sign-in page.');
      setBusy(false);
    }
  }

  const message = !configured
    ? 'Sign-in is not set up yet: the web app needs the AUTH_TENANT_SUBDOMAIN, AUTH_TENANT_ID and AUTH_CLIENT_ID settings.'
    : failed || error;

  return (
    <main className="nx-login">
      <section className="nx-login-brand">
        <div className="nx-login-logo"><span>N</span> NEXORA.</div>
        <div><p className="nx-login-eyebrow">FINANCIAL CLARITY STARTS HERE</p>
          <h1>Take control<br />of your money.</h1>
          <p>Track. Budget. Understand.<br />All in one place.</p>
        </div>
        <small>NEXORA · INST347 CLOUD COMPUTING</small>
      </section>
      <section className="nx-login-panel">
        <div className="nx-login-card">
          <p className="nx-login-eyebrow">YOUR FINANCIAL WORKSPACE</p>
          <h2>Welcome<span>.</span></h2>
          <p className="nx-login-muted">Sign in to your own private NEXORA account, or create one with your email.</p>
          <div className="nx-login-actions">
            <button type="button" className="nx-login-submit" disabled={!configured || busy} onClick={() => go(onSignIn)}>Sign in</button>
            <button type="button" className="nx-login-register" disabled={!configured || busy} onClick={() => go(onRegister)}>Create account</button>
          </div>
          {message && <p className="nx-login-error" role="alert">{message}</p>}
          <div className="nx-login-note"><strong>How your account works</strong>
            <p>New accounts confirm their email with a one-time code and choose a password that meets the security rules. Forgot your password? Choose "Sign in", then "Forgot password?".</p>
            <p>Every account has its own budgets, transactions and receipts. Nobody else can see or change them. This is a class project: do not enter real financial information.</p>
          </div>
          <p className="nx-login-foot">Secured by Microsoft Entra External ID</p>
        </div>
      </section>
    </main>
  );
}
