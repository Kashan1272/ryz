import { useEffect, useRef, useState } from 'react';
import useAsync from '../hooks/useAsync.js';
import { adminApi } from '../lib/api.js';
import { formatDate } from '../lib/format.js';
import { extractCode } from '../lib/tickets.js';
import { PageHeader, StateBlock } from './ui.jsx';

const ACTIONS = {
  viewed: 'Scanned / viewed',
  checked_in: 'Checked in',
  rejected: 'Entry refused at the gate',
  approved: 'Approved by admin',
  declined: 'Declined by admin',
  reset: 'Check-in undone / restored',
  revoked: 'Ticket cancelled',
};

/** Live camera QR reader (Chrome / Android / Edge). Other phones use their camera app, which opens the same page. */
function CameraScanner({ onCode }) {
  const videoRef = useRef(null);
  const [state, setState] = useState('idle'); // idle | on | unsupported | denied
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;

  useEffect(() => {
    if (state !== 'on') return undefined;
    let stream;
    let timer;
    let stopped = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (stopped) return;
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        // eslint-disable-next-line no-undef
        const detector = new BarcodeDetector({ formats: ['qr_code'] });
        const tick = async () => {
          if (stopped) return;
          try {
            const [hit] = await detector.detect(video);
            const code = hit && extractCode(hit.rawValue);
            if (code) {
              navigator.vibrate?.(80);
              onCodeRef.current(code);
              return;
            }
          } catch {
            /* frame not ready yet */
          }
          timer = setTimeout(tick, 200);
        };
        tick();
      } catch {
        setState('denied');
      }
    })();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [state]);

  const start = () => {
    if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) setState('unsupported');
    else setState('on');
  };

  return (
    <section className="panel scan-camera">
      <h2>Scan with this device</h2>
      {state === 'on' ? (
        <>
          <div className="scan-video">
            <video ref={videoRef} playsInline muted />
            <span className="scan-frame" aria-hidden="true" />
          </div>
          <button type="button" className="a-btn a-btn-ghost" onClick={() => setState('idle')}>
            Stop camera
          </button>
        </>
      ) : (
        <>
          <p className="muted">
            Point the camera at a ticket QR. The holder&rsquo;s details open automatically.
          </p>
          {state === 'unsupported' && (
            <p className="notice">
              This browser can&rsquo;t read QR codes itself. Use your phone&rsquo;s camera app instead: scanning the
              QR opens this page with the ticket loaded.
            </p>
          )}
          {state === 'denied' && <p className="notice">Camera access was blocked. Allow it in the browser settings.</p>}
          <button type="button" className="a-btn a-btn-primary" onClick={start}>
            Start camera
          </button>
        </>
      )}
    </section>
  );
}

function ManualEntry({ onCode }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const submit = (e) => {
    e.preventDefault();
    const code = extractCode(value);
    if (!code) return setError('That is not a RYZ ticket code or link.');
    onCode(code);
  };
  return (
    <section className="panel">
      <h2>Enter a code</h2>
      <form className="scan-manual" onSubmit={submit}>
        <label className="sr-only" htmlFor="scan-code">
          Ticket code or link
        </label>
        <input
          id="scan-code"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError('');
          }}
          placeholder="Paste the ticket link or code"
          autoComplete="off"
        />
        <button type="submit" className="a-btn a-btn-primary">
          Open
        </button>
      </form>
      {error && <p className="admin-error">{error}</p>}
    </section>
  );
}

function Verdict({ ticket, justAdmitted }) {
  if (justAdmitted)
    return (
      <div className="verdict is-ok" role="status">
        <strong>&#10003; Admitted</strong>
        <span>Checked in {formatDate(ticket.checked_in_at, true)}</span>
      </div>
    );
  if (ticket.status === 'valid')
    return (
      <div className="verdict is-ready" role="status">
        <strong>Valid ticket</strong>
        <span>Not used yet. Check the person&rsquo;s name, then admit.</span>
      </div>
    );
  if (ticket.status === 'pending')
    return (
      <div className="verdict is-bad" role="alert">
        <strong>&#9888; Not approved yet</strong>
        <span>This registration is still waiting for approval. Do not admit unless you approve it now.</span>
      </div>
    );
  if (ticket.status === 'declined')
    return (
      <div className="verdict is-bad" role="alert">
        <strong>&#10005; Registration declined</strong>
        <span>This person was not approved. Do not admit.</span>
      </div>
    );
  if (ticket.status === 'checked_in')
    return (
      <div className="verdict is-bad" role="alert">
        <strong>&#9888; Already checked in</strong>
        <span>Used {formatDate(ticket.checked_in_at, true)}. Do not admit again.</span>
      </div>
    );
  return (
    <div className="verdict is-bad" role="alert">
      <strong>&#10005; Cancelled ticket</strong>
      <span>This ticket was cancelled by the team. Do not admit.</span>
    </div>
  );
}

function TicketResult({ code, onNavigate }) {
  const { data, loading, error, reload, setData } = useAsync(() => adminApi.tickets.scan(code), [code]);
  const [busy, setBusy] = useState(false);
  const [justAdmitted, setJustAdmitted] = useState(false);
  const [notice, setNotice] = useState('');

  const run = async (fn) => {
    setBusy(true);
    setNotice('');
    try {
      await fn();
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(false);
    }
  };

  const admit = () =>
    run(async () => {
      const res = await adminApi.tickets.checkIn(code);
      setData(res.ticket);
      setJustAdmitted(res.admitted);
      navigator.vibrate?.(res.admitted ? 120 : [80, 60, 80]);
    });
  const approve = () =>
    run(async () => {
      setData(await adminApi.tickets.approve(code));
      setJustAdmitted(false);
    });
  const setStatus = (status) =>
    run(async () => {
      setData(await adminApi.tickets.setStatus(code, status));
      setJustAdmitted(false);
    });

  return (
    <StateBlock
      loading={loading}
      error={error?.status === 404 ? { message: 'No ticket matches this QR. It may be fake or deleted. Do not admit.' } : error}
      onRetry={reload}
    >
      {data && (
        <div className="scan-result">
          <Verdict ticket={data} justAdmitted={justAdmitted} />

          <section className="panel holder">
            <div className="holder-head">
              <div>
                <h2>{data.full_name}</h2>
                <span className="chip">{data.role}</span>
              </div>
              <span className="holder-ref">{data.ref}</span>
            </div>
            <dl className="holder-info">
              <div>
                <dt>Email</dt>
                <dd>
                  <a href={`mailto:${data.email}`}>{data.email}</a>
                </dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>
                  <a href={`tel:${data.phone}`}>{data.phone}</a>
                </dd>
              </div>
              <div>
                <dt>Institution</dt>
                <dd>{data.institution || '—'}</dd>
              </div>
              <div>
                <dt>Registered</dt>
                <dd>{formatDate(data.created_at, true)}</dd>
              </div>
            </dl>

            {notice && <p className="notice">{notice}</p>}

            <div className="holder-actions">
              {data.status === 'valid' && (
                <button type="button" className="a-btn a-btn-primary a-btn-big" onClick={admit} disabled={busy}>
                  {busy ? 'Checking in…' : `Admit ${data.full_name.split(' ')[0]}`}
                </button>
              )}
              {(data.status === 'pending' || data.status === 'declined') && (
                <button type="button" className="a-btn a-btn-primary a-btn-big" onClick={approve} disabled={busy}>
                  {busy ? 'Approving…' : 'Approve registration'}
                </button>
              )}
              {data.status === 'checked_in' && (
                <button type="button" className="a-btn a-btn-ghost" onClick={() => setStatus('valid')} disabled={busy}>
                  Undo check-in
                </button>
              )}
              {data.status === 'pending' || data.status === 'declined' ? null : data.status === 'revoked' ? (
                <button type="button" className="a-btn a-btn-ghost" onClick={() => setStatus('valid')} disabled={busy}>
                  Restore ticket
                </button>
              ) : (
                <button
                  type="button"
                  className="a-btn a-btn-text a-btn-danger-text"
                  onClick={() => setStatus('revoked')}
                  disabled={busy}
                >
                  Cancel ticket
                </button>
              )}
            </div>
          </section>

          <section className="panel">
            <h2>Scan history</h2>
            <ol className="history">
              {[...data.scans].reverse().map((s, i) => (
                <li key={i} className={`is-${s.action}`}>
                  <span>{ACTIONS[s.action] || s.action}</span>
                  <time dateTime={s.at}>{formatDate(s.at, true)}</time>
                </li>
              ))}
            </ol>
          </section>

          <button type="button" className="a-btn a-btn-primary scan-next" onClick={() => onNavigate('scan')}>
            Scan next ticket
          </button>
        </div>
      )}
    </StateBlock>
  );
}

export default function Scan({ code, onNavigate }) {
  return (
    <>
      <PageHeader
        title={code ? 'Ticket check' : 'Scan tickets'}
        subtitle={code ? 'Verify the holder, then admit.' : 'Check people in at the entrance.'}
      >
        {code && (
          <button type="button" className="a-btn a-btn-ghost" onClick={() => onNavigate('scan')}>
            Back to scanner
          </button>
        )}
      </PageHeader>
      {code ? (
        <TicketResult code={code} onNavigate={onNavigate} />
      ) : (
        <div className="scan-grid">
          <CameraScanner onCode={(c) => onNavigate('scan', c)} />
          <ManualEntry onCode={(c) => onNavigate('scan', c)} />
        </div>
      )}
    </>
  );
}
