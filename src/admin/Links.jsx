import { useState } from 'react';
import useAsync from '../hooks/useAsync.js';
import { adminApi } from '../lib/api.js';
import { formatDate } from '../lib/format.js';
import { roles as ALL_ROLES } from '../data/content.js';
import { ConfirmDialog, PageHeader, StateBlock } from './ui.jsx';

export const linkUrl = (token) => `${window.location.origin}/register/${token}`;
const EMPTY = { name: '', roles: [...ALL_ROLES], fee_amount: '', payment_details: '', max_registrations: '' };
const money = (n) => `PKR ${Number(n).toLocaleString('en-PK')}`;

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    window.prompt('Copy this link', text);
    return false;
  }
}

function LinkForm({ initial, onSave, onCancel, busy, error }) {
  const [f, setF] = useState(initial);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const toggleRole = (r) =>
    setF((x) => ({ ...x, roles: x.roles.includes(r) ? x.roles.filter((y) => y !== r) : [...x.roles, r] }));
  const submit = (e) => {
    e.preventDefault();
    onSave({
      name: f.name.trim(),
      roles: ALL_ROLES.filter((r) => f.roles.includes(r)),
      fee_amount: f.fee_amount === '' ? null : Number(f.fee_amount),
      payment_details: f.payment_details.trim(),
      max_registrations: f.max_registrations === '' ? null : Number(f.max_registrations),
    });
  };
  return (
    <form className="panel link-form" onSubmit={submit}>
      <h2>{initial.id ? 'Edit link' : 'New registration link'}</h2>
      <div className="link-grid">
        <label>
          <span>Link name (who it&rsquo;s for)</span>
          <input value={f.name} onChange={set('name')} placeholder="e.g. IUB Students: Batch 1" required minLength={2} maxLength={80} />
        </label>
        <label>
          <span>Fee (PKR)</span>
          <input type="number" min="0" inputMode="numeric" value={f.fee_amount} onChange={set('fee_amount')} placeholder="e.g. 1500" />
        </label>
        <label className="span-all">
          <span>Payment details shown to students</span>
          <textarea
            rows={3}
            value={f.payment_details}
            onChange={set('payment_details')}
            maxLength={600}
            placeholder={'e.g. JazzCash / Easypaisa: 0300 0000000 (Account title: RYZ)\nBank: Meezan 0000-0000000000'}
          />
        </label>
        <fieldset className="span-all">
          <legend>Passes allowed on this link</legend>
          <div className="role-checks">
            {ALL_ROLES.map((r) => (
              <label key={r} className="check">
                <input type="checkbox" checked={f.roles.includes(r)} onChange={() => toggleRole(r)} /> {r}
              </label>
            ))}
          </div>
        </fieldset>
        <label>
          <span>Max registrations (optional)</span>
          <input type="number" min="1" inputMode="numeric" value={f.max_registrations} onChange={set('max_registrations')} placeholder="No limit" />
        </label>
      </div>
      {error && <p className="admin-error">{error}</p>}
      <div className="sales-actions">
        <button type="button" className="a-btn a-btn-ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="submit" className="a-btn a-btn-primary" disabled={busy || !f.roles.length}>
          {busy ? 'Saving…' : initial.id ? 'Save changes' : 'Generate & copy link'}
        </button>
      </div>
    </form>
  );
}

/** Generate registration links; registrations made through each one are tracked here. */
export default function Links({ onNavigate }) {
  const { data, loading, error, reload, setData } = useAsync(() => adminApi.links.list(), []);
  const [editing, setEditing] = useState(null); // null | EMPTY | link
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [fresh, setFresh] = useState(null); // { url, copied }
  const [copiedId, setCopiedId] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [notice, setNotice] = useState('');

  const save = async (payload) => {
    setBusy(true);
    setFormError('');
    try {
      if (editing.id) {
        const updated = await adminApi.links.update(editing.id, payload);
        setData(data.map((l) => (l.id === updated.id ? { ...l, ...updated } : l)));
        setNotice(`Saved “${updated.name}”.`);
      } else {
        const created = await adminApi.links.create(payload);
        const url = linkUrl(created.token);
        const copied = await copyText(url);
        setFresh({ url, copied, name: created.name });
        setData([created, ...(data || [])]);
      }
      setEditing(null);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const copy = async (link) => {
    await copyText(linkUrl(link.token));
    setCopiedId(link.id);
    setTimeout(() => setCopiedId(''), 2000);
  };

  const toggleActive = async (link) => {
    try {
      const updated = await adminApi.links.update(link.id, { active: !link.active });
      setData(data.map((l) => (l.id === link.id ? { ...l, ...updated } : l)));
      setNotice(updated.active ? `“${link.name}” is open again.` : `“${link.name}” is closed. The link no longer accepts registrations.`);
    } catch (err) {
      setNotice(err.message);
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await adminApi.links.remove(pendingDelete.id);
      setData(data.filter((l) => l.id !== pendingDelete.id));
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(false);
      setPendingDelete(null);
    }
  };

  const viewRegistrations = (link) => {
    sessionStorage.setItem('ryz:approvalsLink', link.id);
    onNavigate('approvals');
  };

  return (
    <>
      <PageHeader title="Registration links" subtitle="Generate a link, share it, and see everyone who registers through it.">
        <button type="button" className="a-btn a-btn-ghost" onClick={reload}>
          Refresh
        </button>
        <button
          type="button"
          className="a-btn a-btn-primary"
          onClick={() => {
            setFresh(null);
            setFormError('');
            setEditing(EMPTY);
          }}
        >
          Generate registration link
        </button>
      </PageHeader>

      {fresh && (
        <div className="link-fresh" role="status">
          <strong>{fresh.copied ? '✓ Link generated and copied' : 'Link generated'}: {fresh.name}</strong>
          <code>{fresh.url}</code>
          <div className="send-btns">
            <button type="button" className="a-btn a-btn-ghost a-btn-small" onClick={() => copyText(fresh.url).then(() => setFresh({ ...fresh, copied: true }))}>
              Copy again
            </button>
            <a
              className="a-btn a-btn-wa a-btn-small"
              href={`https://wa.me/?text=${encodeURIComponent(`Register for RYZ'27 here: ${fresh.url}`)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Share on WhatsApp
            </a>
          </div>
        </div>
      )}

      {editing && (
        <LinkForm
          initial={
            editing.id
              ? {
                  ...editing,
                  fee_amount: editing.fee_amount ?? '',
                  max_registrations: editing.max_registrations ?? '',
                }
              : editing
          }
          onSave={save}
          onCancel={() => setEditing(null)}
          busy={busy}
          error={formError}
        />
      )}

      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}

      <StateBlock
        loading={loading}
        error={error}
        onRetry={reload}
        empty={data && !data.length ? 'No links yet. Generate one and share it with students.' : null}
      >
        <ul className="link-list">
          {(data || []).map((l) => (
            <li key={l.id} className={`link-card ${l.active ? '' : 'is-closed'}`}>
              <div className="link-top">
                <div>
                  <h3>{l.name}</h3>
                  <div className="approve-meta muted">
                    <span className={`chip ${l.active ? 'chip-live' : 'chip-draft'}`}>{l.active ? 'Open' : 'Closed'}</span>
                    {l.fee_amount != null && <span>{money(l.fee_amount)}</span>}
                    <span>{l.roles.length === ALL_ROLES.length ? 'All passes' : l.roles.join(', ')}</span>
                    <span>Created {formatDate(l.created_at)}</span>
                  </div>
                </div>
                <div className="link-url">
                  <code>{linkUrl(l.token)}</code>
                  <button type="button" className="a-btn a-btn-primary a-btn-small" onClick={() => copy(l)}>
                    {copiedId === l.id ? 'Copied ✓' : 'Copy link'}
                  </button>
                </div>
              </div>
              <dl className="link-stats">
                <div>
                  <dt>Registered</dt>
                  <dd>
                    {l.used}
                    {l.max_registrations ? <small> / {l.max_registrations}</small> : null}
                  </dd>
                </div>
                <div>
                  <dt>Awaiting approval</dt>
                  <dd className={l.pending ? 'is-warn-gold' : ''}>{l.pending}</dd>
                </div>
                <div>
                  <dt>Approved</dt>
                  <dd>{l.approved}</dd>
                </div>
                <div>
                  <dt>Checked in</dt>
                  <dd>{l.checked_in}</dd>
                </div>
              </dl>
              <div className="link-actions">
                <button type="button" className="a-btn a-btn-ghost a-btn-small" onClick={() => viewRegistrations(l)}>
                  View registrations
                </button>
                <button type="button" className="a-btn a-btn-text" onClick={() => { setFresh(null); setFormError(''); setEditing(l); }}>
                  Edit
                </button>
                <button type="button" className="a-btn a-btn-text" onClick={() => toggleActive(l)}>
                  {l.active ? 'Close link' : 'Reopen link'}
                </button>
                {!l.used && (
                  <button type="button" className="a-btn a-btn-text a-btn-danger-text" onClick={() => setPendingDelete(l)}>
                    Delete
                  </button>
                )}
                {l.last_registration_at && <span className="muted link-last">Last registration {formatDate(l.last_registration_at, true)}</span>}
              </div>
            </li>
          ))}
        </ul>
      </StateBlock>

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete link?"
        message={pendingDelete ? `“${pendingDelete.name}” will stop working. No one has registered through it yet.` : ''}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
        busy={busy}
      />
    </>
  );
}
