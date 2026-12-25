import { useState } from 'react';
import logo from '../logo-mark.png';
import { adminApi } from '../lib/api.js';

export default function Login({ onSuccess }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!password) {
      setError('Enter the admin password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await adminApi.login(password);
      setPassword('');
      onSuccess();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <form className="login-card" onSubmit={submit} noValidate>
        <img src={logo} alt="" className="login-crest" />
        <h1>RYZ Admin</h1>
        <p className="muted">Sign in to manage registrations and news.</p>

        <label htmlFor="admin-password">Password</label>
        <input
          id="admin-password"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? 'login-error' : undefined}
        />
        {error && (
          <p className="admin-error" id="login-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="a-btn a-btn-primary" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <a className="login-back" href="/">
          &larr; Back to the website
        </a>
      </form>
    </div>
  );
}
