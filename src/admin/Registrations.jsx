import { useMemo, useState } from 'react';
import useAsync from '../hooks/useAsync.js';
import { adminApi } from '../lib/api.js';
import { formatDate } from '../lib/format.js';
import { roles } from '../data/content.js';
import { ConfirmDialog, PageHeader, StateBlock } from './ui.jsx';
import ProofButton from './ProofButton.jsx';

export default function Registrations() {
  const { data, loading, error, reload, setData } = useAsync(() => adminApi.registrations.list(), []);
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [openId, setOpenId] = useState(null);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data || []).filter(
      (r) =>
        (!role || r.role === role) &&
        (!q || [r.full_name, r.email, r.phone, r.institution, r.link_name, r.payment_reference].some((v) => v?.toLowerCase().includes(q)))
    );
  }, [data, query, role]);

  const exportCsv = async () => {
    setNotice('');
    try {
      const res = await adminApi.registrations.exportCsv();
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ryz-registrations.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setNotice(err.message);
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await adminApi.registrations.remove(pending.id);
      setData(data.filter((r) => r.id !== pending.id));
      setNotice(`Removed ${pending.full_name}.`);
      setPending(null);
    } catch (err) {
      setNotice(err.message);
      setPending(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Registrations"
        subtitle={data ? `${data.length} registered · showing ${rows.length}` : 'Everyone who signed up for RYZ’27.'}
      >
        <button type="button" className="a-btn a-btn-ghost" onClick={reload}>
          Refresh
        </button>
        <button type="button" className="a-btn a-btn-primary" onClick={exportCsv} disabled={!data?.length}>
          Export CSV
        </button>
      </PageHeader>

      <div className="toolbar">
        <label className="sr-only" htmlFor="reg-search">
          Search registrations
        </label>
        <input
          id="reg-search"
          type="search"
          placeholder="Search name, email, phone, institution, link or transaction ID"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <label className="sr-only" htmlFor="reg-role">
          Filter by role
        </label>
        <select id="reg-role" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">All roles</option>
          {roles.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}

      <StateBlock
        loading={loading}
        error={error}
        onRetry={reload}
        empty={
          data && !data.length
            ? 'No registrations yet.'
            : data && !rows.length
              ? 'No registrations match your search.'
              : null
        }
      >
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Contact</th>
                <th scope="col">Role</th>
                <th scope="col">Link / payment</th>
                <th scope="col">Registered</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <FragmentRow
                  key={r.id}
                  r={r}
                  open={openId === r.id}
                  onToggle={() => setOpenId(openId === r.id ? null : r.id)}
                  onDelete={() => setPending(r)}
                />
              ))}
            </tbody>
          </table>
        </div>
      </StateBlock>

      <ConfirmDialog
        open={!!pending}
        title="Delete registration?"
        message={pending ? `${pending.full_name} (${pending.email}) will be removed permanently.` : ''}
        onConfirm={confirmDelete}
        onCancel={() => setPending(null)}
        busy={busy}
      />
    </>
  );
}

function FragmentRow({ r, open, onToggle, onDelete }) {
  return (
    <>
      <tr className={open ? 'is-open' : ''}>
        <td data-label="Name">
          <button type="button" className="row-toggle" onClick={onToggle} aria-expanded={open}>
            {r.full_name}
          </button>
        </td>
        <td data-label="Contact">
          <a href={`mailto:${r.email}`}>{r.email}</a>
          <span className="cell-sub">{r.phone}</span>
        </td>
        <td data-label="Role">
          <span className="chip">{r.role}</span>
        </td>
        <td data-label="Link / payment">
          {r.link_name || <span className="muted">—</span>}
          {r.payment_reference && (
            <span className="cell-sub">
              {r.payment_method} · {r.payment_reference}
            </span>
          )}
        </td>
        <td data-label="Registered" className="nowrap">{formatDate(r.created_at, true)}</td>
        <td className="cell-actions">
          <button type="button" className="a-btn a-btn-text a-btn-danger-text" onClick={onDelete}>
            Delete
          </button>
        </td>
      </tr>
      {open && (
        <tr className="row-detail">
          <td colSpan={6}>
            <div className="detail-grid">
              <div>
                <strong>Institution</strong>
                <p>{r.institution || <span className="muted">Not given</span>}</p>
                <strong>Message</strong>
                <p>{r.message || <span className="muted">No message left.</span>}</p>
              </div>
              <div>
                <strong>Payment</strong>
                <p>
                  {r.payment_method ? (
                    <>
                      {r.payment_method} · Txn <span className="mono">{r.payment_reference}</span>
                      {r.payment_amount != null && ` · PKR ${Number(r.payment_amount).toLocaleString('en-PK')}`}
                    </>
                  ) : (
                    <span className="muted">No payment details (registered before payment proof was required)</span>
                  )}
                </p>
                {r.has_payment_proof && <ProofButton registrationId={r.id} details={`${r.full_name} · ${r.payment_method} · ${r.payment_reference}`} />}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
