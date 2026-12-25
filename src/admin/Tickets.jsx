import { useMemo, useState } from 'react';
import useAsync from '../hooks/useAsync.js';
import { adminApi } from '../lib/api.js';
import { formatDate } from '../lib/format.js';
import { PageHeader, StateBlock } from './ui.jsx';
import SalesPanel from './SalesPanel.jsx';

const STATUS = {
  pending: { label: 'Awaiting approval', chip: 'chip-pending' },
  declined: { label: 'Declined', chip: 'chip-revoked' },
  valid: { label: 'Approved · not arrived', chip: 'chip-draft' },
  checked_in: { label: 'Checked in', chip: 'chip-live' },
  revoked: { label: 'Cancelled', chip: 'chip-revoked' },
};

export default function Tickets({ onNavigate }) {
  const { data, loading, error, reload: reloadList } = useAsync(() => adminApi.tickets.list(), []);
  const stats = useAsync(() => adminApi.tickets.stats(), []);
  const reload = () => {
    reloadList();
    stats.reload();
  };
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [notice, setNotice] = useState('');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data || []).filter(
      (t) =>
        (!status || t.status === status) &&
        (!q || [t.full_name, t.email, t.phone, t.ref, t.institution].some((v) => v?.toLowerCase().includes(q)))
    );
  }, [data, query, status]);

  const exportCsv = async () => {
    setNotice('');
    try {
      const res = await adminApi.tickets.exportCsv();
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ryz-tickets.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setNotice(err.message);
    }
  };

  const issueMissing = async () => {
    setNotice('');
    try {
      const { issued, sold_out_skipped: skipped } = await adminApi.tickets.issueMissing();
      setNotice(
        (issued ? `Issued ${issued} new ticket${issued === 1 ? '' : 's'}.` : 'Everyone already has a ticket.') +
          (skipped ? ` ${skipped} could not get one: sold out.` : '')
      );
      if (issued) reload();
    } catch (err) {
      setNotice(err.message);
    }
  };

  return (
    <>
      <PageHeader title="Tickets" subtitle="Every QR pass and who has arrived.">
        <button type="button" className="a-btn a-btn-ghost" onClick={reload}>
          Refresh
        </button>
        <button type="button" className="a-btn a-btn-ghost" onClick={issueMissing}>
          Issue missing tickets
        </button>
        <button type="button" className="a-btn a-btn-primary" onClick={exportCsv} disabled={!data?.length}>
          Export CSV
        </button>
      </PageHeader>

      <SalesPanel stats={stats.data} onChange={stats.setData} />
      {stats.error && <p className="notice">{stats.error.message}</p>}

      <h2 className="section-title">All tickets</h2>
      <div className="toolbar">
        <label className="sr-only" htmlFor="ticket-search">
          Search tickets
        </label>
        <input
          id="ticket-search"
          type="search"
          placeholder="Search name, email, phone or ticket number"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <label className="sr-only" htmlFor="ticket-status">
          Filter by status
        </label>
        <select id="ticket-status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {Object.entries(STATUS).map(([value, s]) => (
            <option key={value} value={value}>
              {s.label}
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
            ? 'No tickets yet. Tickets are issued automatically when people register.'
            : data && !rows.length
              ? 'No tickets match your search.'
              : null
        }
      >
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Ticket</th>
                <th scope="col">Holder</th>
                <th scope="col">Pass</th>
                <th scope="col">Status</th>
                <th scope="col">Last scan</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td data-label="Ticket" className="nowrap mono">
                    {t.ref}
                  </td>
                  <td data-label="Holder">
                    {t.full_name}
                    <span className="cell-sub">{t.email}</span>
                  </td>
                  <td data-label="Pass">
                    <span className="chip">{t.role}</span>
                  </td>
                  <td data-label="Status">
                    <span className={`chip ${STATUS[t.status]?.chip || ''}`}>{STATUS[t.status]?.label || t.status}</span>
                    {t.checked_in_at && <span className="cell-sub">{formatDate(t.checked_in_at, true)}</span>}
                  </td>
                  <td data-label="Last scan" className="nowrap">
                    {t.last_scan_at ? formatDate(t.last_scan_at, true) : <span className="muted">Never</span>}
                    {t.scan_count > 0 && <span className="cell-sub">{t.scan_count} scan{t.scan_count === 1 ? '' : 's'}</span>}
                  </td>
                  <td className="cell-actions">
                    <button type="button" className="a-btn a-btn-text" onClick={() => onNavigate('scan', t.code)}>
                      Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </StateBlock>
    </>
  );
}
