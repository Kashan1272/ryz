import { useEffect, useMemo, useState } from 'react';
import useAsync from '../hooks/useAsync.js';
import { adminApi } from '../lib/api.js';
import { formatDate } from '../lib/format.js';
import { roles } from '../data/content.js';
import { approvalMessage, ticketPageLink, whatsappLink } from '../lib/tickets.js';
import { PageHeader, StateBlock } from './ui.jsx';
import ProofButton from './ProofButton.jsx';

const VIEWS = [
  { id: 'pending', label: 'Waiting' },
  { id: 'approved', label: 'Recently approved' },
  { id: 'declined', label: 'Declined' },
];

const money = (n) => `PKR ${Number(n).toLocaleString('en-PK')}`;

function PaymentLine({ t }) {
  return (
    <div className="approve-pay">
      <span className="pay-chip">{t.payment_method || 'No payment info'}</span>
      {t.payment_reference && (
        <span>
          Txn <strong className="mono">{t.payment_reference}</strong>
        </span>
      )}
      {t.payment_amount != null && <span>{money(t.payment_amount)}</span>}
      {t.link_name && <span className="muted">via {t.link_name}</span>}
      <ProofButton
        registrationId={t.registration_id}
        details={`${t.full_name} · ${t.payment_method || ''} · ${t.payment_reference || ''}${t.payment_amount != null ? ` · ${money(t.payment_amount)}` : ''}`}
      />
    </div>
  );
}

function SendButtons({ ticket }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(approvalMessage(ticket));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this message', approvalMessage(ticket));
    }
  };
  return (
    <span className="send-btns">
      <a
        className="a-btn a-btn-wa"
        href={whatsappLink(ticket.phone, approvalMessage(ticket))}
        target="_blank"
        rel="noopener noreferrer"
      >
        Send on WhatsApp
      </a>
      <button type="button" className="a-btn a-btn-text" onClick={copy}>
        {copied ? 'Copied ✓' : 'Copy message'}
      </button>
    </span>
  );
}

/** Students register → wait here → an admin approves → their link shows the QR ticket. */
export default function Approvals({ onNavigate }) {
  const { data, loading, error, reload, setData } = useAsync(() => adminApi.tickets.list(), []);
  const stats = useAsync(() => adminApi.tickets.stats(), []);
  const links = useAsync(() => adminApi.links.list(), []);
  // "View registrations" on the Links tab opens this list filtered to that link.
  const [linkId, setLinkId] = useState(() => sessionStorage.getItem('ryz:approvalsLink') || '');
  useEffect(() => {
    sessionStorage.removeItem('ryz:approvalsLink');
  }, []);
  const [view, setView] = useState('pending');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [busy, setBusy] = useState(null); // code | 'bulk'
  const [notice, setNotice] = useState(null); // { kind, text }

  const counts = useMemo(() => {
    const c = { pending: 0, approved: 0, declined: 0 };
    (data || []).forEach((t) => {
      if (t.status === 'pending') c.pending += 1;
      else if (t.status === 'declined') c.declined += 1;
      else if (t.approved_at) c.approved += 1;
    });
    return c;
  }, [data]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const inView = (t) =>
      view === 'pending' ? t.status === 'pending' : view === 'declined' ? t.status === 'declined' : !!t.approved_at && t.status !== 'declined';
    const list = (data || []).filter(
      (t) =>
        inView(t) &&
        (!role || t.role === role) &&
        (!linkId || t.link_id === linkId) &&
        (!q || [t.full_name, t.email, t.phone, t.institution, t.ref, t.payment_reference].some((v) => v?.toLowerCase().includes(q)))
    );
    // waiting: oldest first (fair queue); approved: newest approval first
    return view === 'approved'
      ? list.sort((a, b) => String(b.approved_at).localeCompare(String(a.approved_at)))
      : list.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  }, [data, view, query, role, linkId]);

  const replace = (ticket) => setData((data || []).map((t) => (t.code === ticket.code ? { ...t, ...ticket } : t)));

  const act = async (ticket, kind) => {
    setBusy(ticket.code);
    setNotice(null);
    try {
      const updated = kind === 'approve' ? await adminApi.tickets.approve(ticket.code) : await adminApi.tickets.decline(ticket.code);
      replace(updated);
      setSelected((s) => {
        const n = new Set(s);
        n.delete(ticket.code);
        return n;
      });
      setNotice(
        kind === 'approve'
          ? { kind: 'ok', text: `${ticket.full_name} approved. Their registration page now shows Approved with the QR ticket.`, ticket: updated }
          : { kind: 'info', text: `${ticket.full_name} declined. Their registration page shows “Not approved”.` }
      );
      stats.reload();
      window.dispatchEvent(new Event('ryz:approvals'));
    } catch (err) {
      setNotice({ kind: 'error', text: err.message });
    } finally {
      setBusy(null);
    }
  };

  const approveSelected = async () => {
    setBusy('bulk');
    setNotice(null);
    try {
      const res = await adminApi.tickets.approveMany([...selected]);
      setSelected(new Set());
      await reload();
      stats.reload();
      window.dispatchEvent(new Event('ryz:approvals'));
      const failed = res.failed.length ? ` ${res.failed.length} not approved: ${res.failed[0].reason}` : '';
      setNotice({ kind: res.failed.length ? 'error' : 'ok', text: `Approved ${res.approved.length}.${failed}` });
    } catch (err) {
      setNotice({ kind: 'error', text: err.message });
    } finally {
      setBusy(null);
    }
  };

  const toggle = (code) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(code)) n.delete(code);
      else n.add(code);
      return n;
    });
  const allShown = rows.length > 0 && rows.every((r) => selected.has(r.code));
  const toggleAll = () => setSelected(allShown ? new Set() : new Set(rows.map((r) => r.code)));

  const seats = stats.data;

  return (
    <>
      <PageHeader title="Approvals" subtitle="Check the payment proof, then approve to assign the member their QR ticket.">
        <button type="button" className="a-btn a-btn-ghost" onClick={() => { reload(); stats.reload(); }}>
          Refresh
        </button>
      </PageHeader>

      <div className="approve-bar">
        <div className="seg" role="tablist" aria-label="Approval lists">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={view === v.id}
              className={view === v.id ? 'is-active' : ''}
              onClick={() => {
                setView(v.id);
                setSelected(new Set());
              }}
            >
              {v.label} <span className="seg-count">{counts[v.id]}</span>
            </button>
          ))}
        </div>
        {seats && (
          <p className="muted seats-left">
            Seats left: <strong>{seats.remaining ?? 'no limit'}</strong>
            {seats.capacity != null && ` of ${seats.capacity}`}
          </p>
        )}
      </div>

      <div className="toolbar">
        <label className="sr-only" htmlFor="ap-link">
          Registration link
        </label>
        <select id="ap-link" value={linkId} onChange={(e) => setLinkId(e.target.value)}>
          <option value="">All links</option>
          {(links.data || []).map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="ap-search">
          Search
        </label>
        <input
          id="ap-search"
          type="search"
          placeholder="Search name, phone, email, ticket or transaction ID"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <label className="sr-only" htmlFor="ap-role">
          Pass type
        </label>
        <select id="ap-role" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">All passes</option>
          {roles.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      {notice && (
        <div className={`notice notice-${notice.kind}`} role="status">
          <span>{notice.text}</span>
          {notice.ticket && <SendButtons ticket={notice.ticket} />}
        </div>
      )}

      {view === 'pending' && rows.length > 0 && (
        <div className="bulk-bar">
          <label className="check">
            <input type="checkbox" checked={allShown} onChange={toggleAll} /> Select all ({rows.length})
          </label>
          <button
            type="button"
            className="a-btn a-btn-primary"
            onClick={approveSelected}
            disabled={!selected.size || busy === 'bulk'}
          >
            {busy === 'bulk' ? 'Approving…' : `Approve selected (${selected.size})`}
          </button>
        </div>
      )}

      <StateBlock
        loading={loading}
        error={error}
        onRetry={reload}
        empty={
          data && !rows.length
            ? view === 'pending'
              ? 'No one is waiting for approval. 🎉'
              : view === 'approved'
                ? 'No approvals yet.'
                : 'No declined registrations.'
            : null
        }
      >
        <ul className="approve-list">
          {rows.map((t) => (
            <li key={t.code} className={`approve-item ${selected.has(t.code) ? 'is-selected' : ''}`}>
              {view === 'pending' && (
                <input
                  type="checkbox"
                  className="approve-check"
                  aria-label={`Select ${t.full_name}`}
                  checked={selected.has(t.code)}
                  onChange={() => toggle(t.code)}
                />
              )}
              <div className="approve-main">
                <div className="approve-name">
                  <strong>{t.full_name}</strong>
                  <span className="chip">{t.role}</span>
                  {t.status !== 'pending' && t.status !== 'declined' && (
                    <span className={`chip ${t.status === 'checked_in' ? 'chip-live' : t.status === 'revoked' ? 'chip-revoked' : ''}`}>
                      {t.status === 'checked_in' ? 'Checked in' : t.status === 'revoked' ? 'Cancelled' : 'Approved'}
                    </span>
                  )}
                </div>
                <div className="approve-meta">
                  <a href={`mailto:${t.email}`}>{t.email}</a>
                  <span>{t.phone}</span>
                  {t.institution && <span>{t.institution}</span>}
                </div>
                <PaymentLine t={t} />
                <div className="approve-meta muted">
                  <span className="mono">{t.ref}</span>
                  <span>
                    {view === 'approved' && t.approved_at
                      ? `Approved ${formatDate(t.approved_at, true)}`
                      : `Registered ${formatDate(t.created_at, true)}`}
                  </span>
                </div>
              </div>
              <div className="approve-actions">
                {t.status === 'pending' && (
                  <>
                    <button type="button" className="a-btn a-btn-primary" onClick={() => act(t, 'approve')} disabled={!!busy}>
                      {busy === t.code ? 'Working…' : 'Approve'}
                    </button>
                    <button type="button" className="a-btn a-btn-text a-btn-danger-text" onClick={() => act(t, 'decline')} disabled={!!busy}>
                      Decline
                    </button>
                  </>
                )}
                {t.status === 'declined' && (
                  <button type="button" className="a-btn a-btn-ghost" onClick={() => act(t, 'approve')} disabled={!!busy}>
                    {busy === t.code ? 'Working…' : 'Approve anyway'}
                  </button>
                )}
                {view === 'approved' && (
                  <>
                    <SendButtons ticket={t} />
                    <a className="a-btn a-btn-text" href={ticketPageLink(t.code)} target="_blank" rel="noopener noreferrer">
                      View ticket
                    </a>
                    <button type="button" className="a-btn a-btn-text" onClick={() => onNavigate('scan', t.code)}>
                      Details
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </StateBlock>
    </>
  );
}
