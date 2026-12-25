import { useEffect, useState } from 'react';
import logo from '../logo-mark.png';
import Overview from './Overview.jsx';
import Registrations from './Registrations.jsx';
import Tickets from './Tickets.jsx';
import Approvals from './Approvals.jsx';
import Links from './Links.jsx';
import { adminApi } from '../lib/api.js';
import Scan from './Scan.jsx';
import NewsManager from './NewsManager.jsx';
import { extractCode } from '../lib/tickets.js';

const TABS = [
  { id: 'overview', label: 'Overview', Component: Overview },
  { id: 'links', label: 'Registration links', Component: Links },
  { id: 'approvals', label: 'Approvals', Component: Approvals },
  { id: 'scan', label: 'Scan tickets', Component: Scan },
  { id: 'tickets', label: 'Tickets', Component: Tickets },
  { id: 'registrations', label: 'Registrations', Component: Registrations },
  { id: 'news', label: 'News', Component: NewsManager },
];

// A scanned QR opens /admin/scan/<code>; everything else uses #tab.
const codeFromPath = () => extractCode(window.location.pathname);

const fromLocation = () => {
  if (codeFromPath()) return 'scan';
  const id = window.location.hash.slice(1);
  return TABS.some((t) => t.id === id) ? id : 'overview';
};

export default function Dashboard({ onLogout }) {
  const [tab, setTab] = useState(fromLocation);
  const [scanCode, setScanCode] = useState(codeFromPath);
  const [pending, setPending] = useState(0);

  // Badge on the Approvals tab: refreshed whenever the tab changes and every minute.
  useEffect(() => {
    const load = () => adminApi.summary().then((s) => setPending(s.pending || 0)).catch(() => {});
    load();
    const timer = setInterval(load, 60000);
    window.addEventListener('ryz:approvals', load);
    return () => {
      clearInterval(timer);
      window.removeEventListener('ryz:approvals', load);
    };
  }, [tab]);

  useEffect(() => {
    const onNav = () => {
      setTab(fromLocation());
      setScanCode(codeFromPath());
    };
    window.addEventListener('hashchange', onNav);
    window.addEventListener('popstate', onNav);
    return () => {
      window.removeEventListener('hashchange', onNav);
      window.removeEventListener('popstate', onNav);
    };
  }, []);

  /** go('tickets'), or go('scan', code) to open one ticket. */
  const go = (id, code = null) => {
    const url = id === 'scan' && code ? `/admin/scan/${encodeURIComponent(code)}` : `/admin#${id}`;
    window.history.pushState(null, '', url);
    setScanCode(id === 'scan' ? code : null);
    setTab(id);
    window.scrollTo(0, 0);
  };

  const { Component } = TABS.find((t) => t.id === tab);

  return (
    <div className="dash">
      <aside className="dash-side">
        <a className="dash-brand" href="/" title="Open the website">
          <img src={logo} alt="" />
          <span>
            RYZ <small>Admin</small>
          </span>
        </a>
        <nav className="dash-nav" aria-label="Admin sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={tab === t.id ? 'is-active' : ''}
              aria-current={tab === t.id ? 'page' : undefined}
              onClick={() => go(t.id)}
            >
              {t.label}
              {t.id === 'approvals' && pending > 0 && <span className="nav-badge">{pending}</span>}
            </button>
          ))}
        </nav>
        <button type="button" className="a-btn a-btn-ghost dash-logout" onClick={onLogout}>
          Sign out
        </button>
      </aside>

      <main className="dash-main">
        <Component key={tab === 'scan' ? scanCode || 'scanner' : tab} onNavigate={go} code={scanCode} />
      </main>
    </div>
  );
}
