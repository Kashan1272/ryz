import { useEffect, useState } from 'react';
import TicketCard from '../ticket/TicketCard.jsx';
import { publicApi } from '../../lib/api.js';

const KEY = (token) => `ryz:registration:${token}`;
const REFRESH_MS = 20000;

/** Remember the ticket on this device after registering through a link. */
export function rememberTicket(token, code) {
  try {
    localStorage.setItem(KEY(token), code);
  } catch {
    /* private mode: the lookup form still works */
  }
}

export function rememberedTicket(token) {
  try {
    return localStorage.getItem(KEY(token)) || '';
  } catch {
    return '';
  }
}

export function forgetTicket(token) {
  try {
    localStorage.removeItem(KEY(token));
  } catch {
    /* ignore */
  }
}

const HEADLINE = {
  pending: 'Awaiting approval',
  valid: 'Approved: download your ticket',
  checked_in: 'Approved: checked in',
  declined: 'Not approved',
  revoked: 'Ticket cancelled',
};

/** Live status of one registration: refreshes by itself while it waits for approval. */
export function RegistrationStatus({ ticket: initial, onClose }) {
  const [ticket, setTicket] = useState(initial);

  useEffect(() => setTicket(initial), [initial]);
  useEffect(() => {
    if (ticket.status !== 'pending') return undefined;
    const timer = setInterval(() => {
      publicApi.ticket(ticket.code).then(setTicket).catch(() => {});
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [ticket.status, ticket.code]);

  return (
    <div className={`reg-status is-${ticket.status}`} role="status" aria-live="polite">
      <p className="reg-status-label">Your registration</p>
      <h3>{HEADLINE[ticket.status] || ticket.status}</h3>
      {ticket.status === 'pending' && (
        <p className="reg-status-hint">The RYZ team is checking your payment. This page updates by itself.</p>
      )}
      <TicketCard ticket={ticket} showLink={ticket.status === 'pending'} />
      {onClose && (
        <button type="button" className="btn btn-ghost btn-small" onClick={onClose}>
          Register someone else
        </button>
      )}
    </div>
  );
}

/** "Already registered? Check your status": email + transaction ID, works on any device. */
export function StatusLookup({ token, onFound }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || reference.trim().length < 4) {
      setError('Enter the email and the transaction ID you registered with.');
      return;
    }
    setBusy(true);
    try {
      const ticket = await publicApi.lookup(email.trim(), reference.trim());
      if (token) rememberTicket(token, ticket.code);
      onFound(ticket);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="status-lookup">
      <button type="button" className="status-lookup-toggle" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        Already registered? <strong>Check your status</strong>
      </button>
      {open && (
        <form className="status-lookup-form" onSubmit={submit} noValidate>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="lookup_email">Email</label>
              <input id="lookup_email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} />
            </div>
            <div className="field">
              <label htmlFor="lookup_ref">Transaction ID</label>
              <input id="lookup_ref" autoComplete="off" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={40} />
            </div>
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-small" disabled={busy}>
            {busy ? 'Checking…' : 'Check status'}
          </button>
        </form>
      )}
    </div>
  );
}
