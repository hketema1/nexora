import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { initAuth, signIn, register, signOut } from './auth.js';
import './styles.css';
import './app.css';

const root = createRoot(document.getElementById('root'));

function show(auth) {
  root.render(
    <React.StrictMode>
      <App auth={auth} onSignIn={signIn} onRegister={register} onSignOut={signOut} />
    </React.StrictMode>,
  );
}

// Finish any sign-in that is coming back from the sign-in page first, then
// show either the sign-in screen or the signed-in user's workspace.
initAuth()
  .then(show)
  .catch((error) => show({ configured: true, account: null, error: error.message }));
