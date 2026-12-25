import { useEffect, useState } from 'react';
import logo from '../logo-mark.png';
import Frame from '../components/Frame.jsx';
import DiamondRule from '../components/DiamondRule.jsx';
import RegistrationForm from '../components/register/RegistrationForm.jsx';
import {
  RegistrationStatus,
  StatusLookup,
  forgetTicket,
  rememberedTicket,
} from '../components/register/StatusCheck.jsx';
import useAsync from '../hooks/useAsync.js';
import { publicApi } from '../lib/api.js';
import { contact } from '../data/content.js';
import '../App.css';
import './register.css';

/** /register/<token>: the registration link the RYZ team generated and shared. */
export default function RegisterPage() {
  const token = decodeURIComponent(window.location.pathname.split('/')[2] || '');
  const { data: link, loading, error } = useAsync(() => publicApi.link(token), [token]);
  // Registered on this device before? Show their status (Awaiting approval / Approved / Not approved).
  const [mine, setMine] = useState(null);
  useEffect(() => {
    const code = rememberedTicket(token);
    if (!code) return;
    publicApi
      .ticket(code)
      .then(setMine)
      .catch(() => forgetTicket(token));
  }, [token]);

  useEffect(() => {
    document.title = "Register for RYZ'27";
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
  }, []);

  const closed = error || (link && !link.open);

  return (
    <main className="reg-page">
      <div className="container narrow">
        <header className="reg-head anim-up">
          <a href="/" className="reg-logo" aria-label="RYZ home">
            <img src={logo} alt="" />
          </a>
          <p className="reg-eyebrow">RYZ&rsquo;27 &middot; Royalty Meets Rhythm</p>
          <h1>Registration</h1>
          {link?.name && <p className="reg-for">{link.name}</p>}
        </header>

        <Frame className="cta register reg-frame anim-up" style={{ animationDelay: '150ms' }}>
          {mine ? (
            <RegistrationStatus
              ticket={mine}
              onClose={() => {
                forgetTicket(token);
                setMine(null);
              }}
            />
          ) : (
            <>
          {loading && <p className="reg-msg">Opening your registration link…</p>}
          {closed && (
            <div className="register-success" role="alert">
              <span className="register-success-mark" aria-hidden="true">
                &#10022;
              </span>
              <h3>{error?.status === 404 ? 'Link not found' : 'Registration closed'}</h3>
              <p>
                {error?.status === 404
                  ? 'This registration link is not valid. Please check the link you received from the RYZ team.'
                  : link?.reason || error?.message}
              </p>
            </div>
          )}
          {link?.open && <RegistrationForm link={{ ...link, token }} onRegistered={setMine} />}
          {!loading && <StatusLookup token={token} onFound={setMine} />}
            </>
          )}

          <p className="register-contact">
            Questions? Email <a href={`mailto:${contact.email}`}>{contact.email}</a> or message us on{' '}
            <a href={`https://wa.me/${contact.whatsapp.number}`} target="_blank" rel="noopener noreferrer">
              WhatsApp ({contact.whatsapp.display})
            </a>
            .
          </p>
          <DiamondRule />
        </Frame>
        <a className="ticket-page-back reg-back" href="/">
          &larr; Back to RYZ
        </a>
      </div>
    </main>
  );
}
