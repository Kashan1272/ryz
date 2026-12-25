import { useEffect, useState } from 'react';
import Login from './Login.jsx';
import Dashboard from './Dashboard.jsx';
import { adminApi } from '../lib/api.js';
import './admin.css';

export default function AdminApp() {
  // The session cookie is HttpOnly, so ask the server whether we're signed in.
  const [status, setStatus] = useState('checking'); // checking | in | out

  useEffect(() => {
    document.title = 'RYZ Admin';
    let meta = document.querySelector('meta[name="robots"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'robots';
      document.head.appendChild(meta);
    }
    meta.content = 'noindex, nofollow';

    adminApi
      .session()
      .then(() => setStatus('in'))
      .catch(() => setStatus('out'));

    const onLogout = () => setStatus('out');
    window.addEventListener('ryz:logout', onLogout);
    return () => window.removeEventListener('ryz:logout', onLogout);
  }, []);

  const logout = async () => {
    try {
      await adminApi.logout();
    } finally {
      setStatus('out');
    }
  };

  return (
    <div className="admin">
      {status === 'checking' && <div className="login"><p className="muted">Checking your session…</p></div>}
      {status === 'in' && <Dashboard onLogout={logout} />}
      {status === 'out' && <Login onSuccess={() => setStatus('in')} />}
    </div>
  );
}
