import { useEffect } from 'react';
import TicketCard from '../components/ticket/TicketCard.jsx';
import useAsync from '../hooks/useAsync.js';
import { publicApi } from '../lib/api.js';
import '../App.css';

/** /ticket/<code>: the holder can reopen or download their pass any time. */
export default function TicketPage() {
  const code = decodeURIComponent(window.location.pathname.split('/')[2] || '');
  const { data, loading, error, setData } = useAsync(() => publicApi.ticket(code), [code]);

  // While waiting for approval, check again every 20 s so the QR appears without a refresh.
  useEffect(() => {
    if (data?.status !== 'pending') return undefined;
    const timer = setInterval(() => {
      publicApi.ticket(code).then(setData).catch(() => {});
    }, 20000);
    return () => clearInterval(timer);
  }, [data?.status, code, setData]);

  useEffect(() => {
    document.title = "Your RYZ'27 ticket";
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
  }, []);

  return (
    <main className="ticket-page">
      <div className="ticket-page-inner">
        {loading && <p className="ticket-page-msg">Loading your ticket…</p>}
        {error && (
          <p className="ticket-page-msg" role="alert">
            {error.status === 404
              ? 'This ticket could not be found. It may have been cancelled. Please contact the RYZ team.'
              : error.message}
          </p>
        )}
        {data && <TicketCard ticket={data} showLink={data.status === 'pending'} />}
        <a className="ticket-page-back" href="/">
          &larr; Back to RYZ
        </a>
      </div>
    </main>
  );
}
