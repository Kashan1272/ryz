import { useEffect, useState } from 'react';
import logo from '../../logo-mark.png';
import { APPROVED, downloadTicket, qrDataUrl, scanUrl, ticketPageLink, ticketPageUrl } from '../../lib/tickets.js';
import './ticket.css';

const STATUS = {
  pending: 'Awaiting approval',
  declined: 'Not approved',
  valid: 'Approved',
  checked_in: 'Checked in',
  revoked: 'Cancelled',
};

const WAITING = {
  pending: {
    title: 'Awaiting approval',
    text: 'The RYZ team is reviewing your registration. Once approved, your QR ticket appears on this link and you can download it.',
  },
  declined: {
    title: 'Not approved',
    text: 'Your registration was not approved. If you think this is a mistake, contact the RYZ team.',
  },
  revoked: {
    title: 'Ticket cancelled',
    text: 'This ticket was cancelled by the RYZ team and will not be accepted at the entrance.',
  },
};

/** The attendee's pass. The QR only appears once an admin has approved the registration. */
export default function TicketCard({ ticket, showLink = false }) {
  const approved = APPROVED.includes(ticket.status);
  const [qr, setQr] = useState('');
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!approved) return undefined;
    let alive = true;
    qrDataUrl(scanUrl(ticket.code)).then((url) => alive && setQr(url));
    return () => {
      alive = false;
    };
  }, [ticket.code, approved]);

  const save = async () => {
    setSaving(true);
    try {
      await downloadTicket(ticket, logo);
    } finally {
      setSaving(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(ticketPageLink(ticket.code));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the link is still visible */
    }
  };

  const waiting = WAITING[ticket.status];

  return (
    <div className={`ticket is-${ticket.status}`}>
      <div className="ticket-head">
        <img src={logo} alt="" className="ticket-logo" />
        <div>
          <p className="ticket-event">RYZ&rsquo;27</p>
          <p className="ticket-tag">Royalty Meets Rhythm</p>
        </div>
        {ticket.status && approved && (
          <span className={`ticket-status is-${ticket.status}`}>{STATUS[ticket.status] || ticket.status}</span>
        )}
      </div>

      {approved ? (
        <div className="ticket-qr">
          {qr ? <img src={qr} alt={`Entry QR code for ${ticket.full_name}`} /> : <span className="ticket-qr-wait" />}
        </div>
      ) : (
        <div className="ticket-waiting" role="status">
          <span className="ticket-waiting-mark" aria-hidden="true">
            {ticket.status === 'pending' ? '⧗' : '✕'}
          </span>
          <strong>{waiting?.title}</strong>
          <p>{waiting?.text}</p>
        </div>
      )}

      <div className="ticket-perf" aria-hidden="true" />

      <dl className="ticket-info">
        <div>
          <dt>Name</dt>
          <dd>{ticket.full_name}</dd>
        </div>
        <div>
          <dt>Pass</dt>
          <dd>{ticket.role}</dd>
        </div>
        <div className="ticket-ref">
          <dt>Ticket</dt>
          <dd>{ticket.ref}</dd>
        </div>
      </dl>

      {showLink && !approved && (
        <div className="ticket-link">
          <span>Your ticket link: save it to check your status</span>
          <code>{ticketPageLink(ticket.code)}</code>
        </div>
      )}

      <div className="ticket-actions">
        {approved && (
          <button type="button" className="btn btn-small" onClick={save} disabled={!qr || saving}>
            {saving ? 'Preparing…' : 'Download ticket'}
          </button>
        )}
        {showLink && !approved && (
          <button type="button" className="btn btn-small" onClick={copy}>
            {copied ? 'Link copied ✓' : 'Copy my link'}
          </button>
        )}
        {showLink && (
          <a className="btn btn-ghost btn-small" href={ticketPageUrl(ticket.code)} target="_blank" rel="noopener">
            Open ticket page
          </a>
        )}
      </div>
      <p className="ticket-note">
        {approved
          ? 'Keep this safe. Show the QR at the entrance; each ticket admits one person once.'
          : 'Keep this link: the same page shows your QR ticket as soon as you are approved.'}
      </p>
    </div>
  );
}
