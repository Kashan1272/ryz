import { useEffect, useState } from 'react';
import { adminApi } from '../lib/api.js';

const fmt = (n) => (n == null ? '∞' : n);
const hourLabel = (iso) =>
  new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });

/** Seats on sale per pass + gate tracking. Edits capacity in place. */
export default function SalesPanel({ stats, onChange }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ total: '', per_role: {} });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!stats || editing) return;
    setDraft({
      total: stats.capacity ?? '',
      per_role: Object.fromEntries(stats.per_role.map((r) => [r.role, r.capacity ?? ''])),
    });
  }, [stats, editing]);

  const toNum = (v) => (v === '' || v == null ? null : Math.max(0, parseInt(v, 10) || 0));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const next = await adminApi.tickets.setCapacity({
        total: toNum(draft.total),
        per_role: Object.fromEntries(Object.entries(draft.per_role).map(([k, v]) => [k, toNum(v)])),
      });
      onChange(next);
      setEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!stats) return null;
  const pct = (a, b) => (b ? Math.min(100, Math.round((a / b) * 100)) : 0);
  const maxArrivals = Math.max(1, ...stats.arrivals_by_hour.map((h) => h.count));

  return (
    <>
      <div className="stats stats-4">
        <div className="stat">
          <span className="stat-label">Approved tickets</span>
          <span className="stat-value">
            {stats.sold}
            <small className="stat-of"> / {fmt(stats.capacity)}</small>
          </span>
          {stats.capacity != null && (
            <span className="progress" aria-label={`${pct(stats.sold, stats.capacity)}% sold`}>
              <span style={{ width: `${pct(stats.sold, stats.capacity)}%` }} />
            </span>
          )}
          {stats.sold_out ? <span className="chip chip-revoked stat-chip">Sold out</span> : null}
        </div>
        <div className="stat">
          <span className="stat-label">Seats left</span>
          <span className="stat-value">{fmt(stats.remaining)}</span>
          <span className="stat-link">{stats.pending} awaiting approval</span>
        </div>
        <div className="stat">
          <span className="stat-label">Checked in</span>
          <span className="stat-value">
            {stats.checked_in}
            <small className="stat-of"> / {stats.checked_in + stats.not_arrived}</small>
          </span>
          <span className="progress" aria-label={`${stats.attendance_rate}% arrived`}>
            <span style={{ width: `${stats.attendance_rate}%` }} />
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">Still to arrive</span>
          <span className="stat-value">{stats.not_arrived}</span>
          <span className="stat-link">{stats.attendance_rate}% attendance</span>
        </div>
      </div>

      <div className="sales-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>Sales &amp; capacity</h2>
            {!editing && (
              <button type="button" className="a-btn a-btn-ghost" onClick={() => setEditing(true)}>
                Edit capacity
              </button>
            )}
          </div>
          <form onSubmit={save}>
            <div className="table-wrap">
              <table className="table sales-table">
                <thead>
                  <tr>
                    <th scope="col">Pass</th>
                    <th scope="col">Capacity</th>
                    <th scope="col">Approved</th>
                    <th scope="col">Left</th>
                    <th scope="col">Checked in</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.per_role.map((r) => (
                    <tr key={r.role}>
                      <td data-label="Pass">
                        {r.role}
                        {r.sold_out && <span className="chip chip-revoked chip-inline">Sold out</span>}
                      </td>
                      <td data-label="Capacity">
                        {editing ? (
                          <input
                            type="number"
                            min="0"
                            inputMode="numeric"
                            placeholder="No limit"
                            aria-label={`${r.role} capacity`}
                            value={draft.per_role[r.role] ?? ''}
                            onChange={(e) =>
                              setDraft((d) => ({ ...d, per_role: { ...d.per_role, [r.role]: e.target.value } }))
                            }
                          />
                        ) : (
                          fmt(r.capacity)
                        )}
                      </td>
                      <td data-label="Sold">
                        {r.sold}
                        {r.capacity != null && (
                          <span className="progress progress-thin">
                            <span style={{ width: `${pct(r.sold, r.capacity)}%` }} />
                          </span>
                        )}
                      </td>
                      <td data-label="Left">{fmt(r.remaining)}</td>
                      <td data-label="Checked in">
                        {r.checked_in} <span className="muted">/ {r.checked_in + r.not_arrived}</span>
                      </td>
                    </tr>
                  ))}
                  <tr className="sales-total">
                    <td data-label="Pass">All passes</td>
                    <td data-label="Capacity">
                      {editing ? (
                        <input
                          type="number"
                          min="0"
                          inputMode="numeric"
                          placeholder="No limit"
                          aria-label="Total capacity"
                          value={draft.total}
                          onChange={(e) => setDraft((d) => ({ ...d, total: e.target.value }))}
                        />
                      ) : (
                        fmt(stats.capacity)
                      )}
                    </td>
                    <td data-label="Sold">{stats.sold}</td>
                    <td data-label="Left">{fmt(stats.remaining)}</td>
                    <td data-label="Checked in">
                      {stats.checked_in} <span className="muted">/ {stats.checked_in + stats.not_arrived}</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            {editing && (
              <div className="sales-actions">
                <p className="muted">Leave a box empty for no limit. Seats are taken on approval; cancelling frees one.</p>
                <button type="button" className="a-btn a-btn-ghost" onClick={() => setEditing(false)} disabled={busy}>
                  Cancel
                </button>
                <button type="submit" className="a-btn a-btn-primary" disabled={busy}>
                  {busy ? 'Saving…' : 'Save capacity'}
                </button>
              </div>
            )}
            {error && <p className="admin-error">{error}</p>}
          </form>
        </section>

        <section className="panel">
          <h2>Gate tracking</h2>
          <dl className="gate-stats">
            <div>
              <dt>Total scans</dt>
              <dd>{stats.scans_total}</dd>
            </div>
            <div>
              <dt>Tickets scanned</dt>
              <dd>{stats.tickets_scanned}</dd>
            </div>
            <div>
              <dt>Refused at gate</dt>
              <dd className={stats.refused_at_gate ? 'is-warn' : ''}>{stats.refused_at_gate}</dd>
            </div>
          </dl>
          <h3 className="gate-sub">Arrivals by hour</h3>
          {stats.arrivals_by_hour.length ? (
            <ul className="bars">
              {stats.arrivals_by_hour.map((h) => (
                <li key={h.hour}>
                  <span className="bar-label">{hourLabel(h.hour)}</span>
                  <span className="bar-track">
                    <span className="bar-fill" style={{ width: `${(h.count / maxArrivals) * 100}%` }} />
                  </span>
                  <span className="bar-value">{h.count}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No one checked in yet.</p>
          )}
        </section>
      </div>
    </>
  );
}
