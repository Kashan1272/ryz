import useAsync from '../hooks/useAsync.js';
import { adminApi } from '../lib/api.js';
import { roles } from '../data/content.js';
import { PageHeader, StateBlock } from './ui.jsx';

export default function Overview({ onNavigate }) {
  const { data, loading, error, reload } = useAsync(() => adminApi.summary(), []);

  const byRole = data?.by_role || {};
  const max = Math.max(1, ...Object.values(byRole));

  return (
    <>
      <PageHeader title="Overview" subtitle="RYZ'27 at a glance.">
        <button type="button" className="a-btn a-btn-ghost" onClick={reload}>
          Refresh
        </button>
        <button type="button" className="a-btn a-btn-primary" onClick={() => onNavigate('scan')}>
          Scan tickets
        </button>
      </PageHeader>

      <StateBlock loading={loading} error={error} onRetry={reload}>
        {data && (
          <>
            <div className="stats">
              <button type="button" className="stat" onClick={() => onNavigate('registrations')}>
                <span className="stat-label">Registrations</span>
                <span className="stat-value">{data.registrations}</span>
                <span className="stat-link">View all &rarr;</span>
              </button>
              <button type="button" className="stat" onClick={() => onNavigate('approvals')}>
                <span className="stat-label">Awaiting approval</span>
                <span className="stat-value">{data.pending}</span>
                <span className="stat-link">{data.pending ? 'Review now' : 'All caught up'} &rarr;</span>
              </button>
              <button type="button" className="stat" onClick={() => onNavigate('tickets')}>
                <span className="stat-label">Tickets approved</span>
                <span className="stat-value">
                  {data.sold}
                  <small className="stat-of"> / {data.capacity ?? '∞'}</small>
                </span>
                <span className="stat-link">{data.sold_out ? 'Sold out' : 'Sales & capacity'} &rarr;</span>
              </button>
              <button type="button" className="stat" onClick={() => onNavigate('tickets')}>
                <span className="stat-label">Checked in</span>
                <span className="stat-value">
                  {data.checked_in}
                  <small className="stat-of"> / {data.tickets}</small>
                </span>
                <span className="stat-link">Tickets &rarr;</span>
              </button>
              <button type="button" className="stat" onClick={() => onNavigate('news')}>
                <span className="stat-label">Published posts</span>
                <span className="stat-value">{data.published}</span>
                <span className="stat-link">
                  {data.news - data.published} draft{data.news - data.published === 1 ? '' : 's'} &rarr;
                </span>
              </button>
            </div>

            <section className="panel">
              <h2>Registrations by role</h2>
              <ul className="bars">
                {roles.map((role) => {
                  const n = byRole[role] || 0;
                  return (
                    <li key={role}>
                      <span className="bar-label">{role}</span>
                      <span className="bar-track">
                        <span className="bar-fill" style={{ width: `${(n / max) * 100}%` }} />
                      </span>
                      <span className="bar-value">{n}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          </>
        )}
      </StateBlock>
    </>
  );
}
