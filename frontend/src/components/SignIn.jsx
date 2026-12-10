import React, { useState } from 'react';
import { DEMO_EMAIL, DEMO_PASSWORD, validDemoCredentials } from '../demo-auth.mjs';
import './SignIn.css';

export default function SignIn({ onSignIn }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  function submit(event) {
    event.preventDefault();
    if (!validDemoCredentials(email, password)) {
      setError('Incorrect demo email or password. Please use the sample credentials below.');
      return;
    }
    setError('');
    onSignIn();
  }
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
          <h2>Welcome back<span>.</span></h2>
          <p className="nx-login-muted">Sign in to explore the Nexora demo.</p>
          <form onSubmit={submit}>
            <label htmlFor="demo-email">Email address</label>
            <input id="demo-email" type="email" required value={email} onChange={e => { setEmail(e.target.value); setError(''); }} placeholder="demo@nexora.example" autoComplete="off" />
            <label htmlFor="demo-password">Demo password</label>
            <div className="nx-login-password">
              <input id="demo-password" type={visible ? 'text' : 'password'} required value={password} onChange={e => { setPassword(e.target.value); setError(''); }} autoComplete="off" />
              <button type="button" aria-pressed={visible} onClick={() => setVisible(v => !v)}>{visible ? 'Hide' : 'Show'}</button>
            </div>
            {error && <p className="nx-login-error" role="alert">{error}</p>}
            <button type="submit" className="nx-login-submit">Sign in to demo</button>
          </form>
          <div className="nx-login-note"><strong>Classroom demo · sample data only</strong>
            <p>This is a simulated login, not secure authentication. Never enter real credentials or financial information.</p>
            <p>Email: {DEMO_EMAIL}<br />Password: {DEMO_PASSWORD}</p>
            <button type="button" className="nx-login-fill" onClick={() => { setEmail(DEMO_EMAIL); setPassword(DEMO_PASSWORD); setError(''); }}>Use demo credentials</button>
          </div>
          <p className="nx-login-foot">Powered by Microsoft Azure</p>
        </div>
      </section>
    </main>
  );
}
