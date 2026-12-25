import Reveal from './Reveal.jsx';
import Frame from './Frame.jsx';
import DiamondRule from './DiamondRule.jsx';
import { contact, join, roleDetails, roles } from '../data/content.js';

/**
 * Homepage "Join" section. Registration happens through links the RYZ team generates and
 * shares (each with its own payment details), so this section explains the passes and the steps.
 */
export default function Register() {
  return (
    <section id="join" className="section">
      <div className="container narrow">
        <Reveal>
          <Frame className="cta register">
            <h2>{join.heading}</h2>
            <p className="register-intro">{join.text}</p>

            <div className="role-cards is-info" aria-label="Passes">
              {roles.map((r) => (
                <div key={r} className="role-card">
                  <span className="role-card-title">{r}</span>
                  {roleDetails[r] && <span className="role-card-text">{roleDetails[r]}</span>}
                </div>
              ))}
            </div>

            <ol className="join-steps">
              <li>
                <strong>Get your registration link</strong>
                <span>The RYZ team shares it with your university, batch or group.</span>
              </li>
              <li>
                <strong>Register &amp; upload payment proof</strong>
                <span>Fill in your details, pay, then add the transaction ID and screenshot.</span>
              </li>
              <li>
                <strong>Get approved, get your QR ticket</strong>
                <span>Reopen your registration link to see your status. Once it says Approved, download your QR and you&rsquo;re in.</span>
              </li>
            </ol>

            <a className="btn" href={`https://wa.me/${contact.whatsapp.number}?text=${encodeURIComponent("Hi RYZ! I'd like a registration link for RYZ'27.")}`} target="_blank" rel="noopener noreferrer">
              Ask for a registration link
            </a>

            <p className="register-contact">
              Questions? Email <a href={`mailto:${contact.email}`}>{contact.email}</a> or message us on{' '}
              <a href={`https://wa.me/${contact.whatsapp.number}`} target="_blank" rel="noopener noreferrer">
                WhatsApp ({contact.whatsapp.display})
              </a>
              .
            </p>
            <p className="cta-signoff">{join.signoff}</p>
            <DiamondRule />
          </Frame>
        </Reveal>
      </div>
    </section>
  );
}
