import { useEffect, useRef, useState } from 'react';
import { adminApi } from '../lib/api.js';

/** Opens the student's payment screenshot (fetched with the admin session, shown from memory). */
export default function ProofButton({ registrationId, label = 'View payment proof', details }) {
  const ref = useRef(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => () => url && URL.revokeObjectURL(url), [url]);

  const open = async () => {
    setError('');
    ref.current?.showModal();
    if (url) return;
    setLoading(true);
    try {
      const res = await adminApi.paymentProof(registrationId);
      setUrl(URL.createObjectURL(await res.blob()));
    } catch (err) {
      setError(err.status === 404 ? 'No payment screenshot was uploaded for this registration.' : err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button type="button" className="a-btn a-btn-ghost a-btn-small" onClick={open}>
        {label}
      </button>
      <dialog ref={ref} className="proof-dialog" onClick={(e) => e.target === ref.current && ref.current.close()}>
        <div className="proof-head">
          <h2>Payment proof</h2>
          <button type="button" className="a-btn a-btn-ghost" onClick={() => ref.current.close()}>
            Close
          </button>
        </div>
        {details && <p className="proof-details">{details}</p>}
        {loading && <p className="muted">Loading…</p>}
        {error && <p className="admin-error">{error}</p>}
        {url && (
          <>
            <img src={url} alt="Payment screenshot uploaded by the student" />
            <a className="a-btn a-btn-text" href={url} target="_blank" rel="noopener noreferrer">
              Open full size
            </a>
          </>
        )}
      </dialog>
    </>
  );
}
