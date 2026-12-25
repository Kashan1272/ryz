import logo from '../logo-mark.png';
import DiamondRule from './DiamondRule.jsx';
import { contact, footer, nav } from '../data/content.js';

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M3.5 6.5 12 13l8.5-6.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M9 8.3c.2-.4.4-.4.7-.4h.5c.2 0 .4 0 .5.4l.7 1.6c.1.2 0 .4-.1.6l-.5.6c-.1.1-.2.3 0 .5.5.9 1.3 1.7 2.3 2.2.2.1.4.1.5-.1l.6-.7c.2-.2.3-.2.6-.1l1.5.7c.3.1.4.3.4.5 0 .5-.2 1.1-.7 1.4-.6.4-1.4.5-2.4.1a8.6 8.6 0 0 1-4.6-4.3c-.4-.9-.3-1.8 0-2.4Z"
        fill="currentColor"
      />
    </svg>
  );
}

export default function Footer({ hasNews = true }) {
  const links = [...nav.filter((n) => hasNews || n.id !== 'news'), { id: 'join', label: 'Register' }];
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <a className="brand" href="#top">
            <img src={logo} alt="" />
            <span className="wordmark">RYZ</span>
          </a>
          <p>{footer.blurb}</p>
          <p className="footer-motto">{footer.motto}</p>
          <p className="footer-place">{footer.place}</p>
        </div>

        <nav aria-label="Footer">
          <h4>Explore</h4>
          <ul className="footer-links">
            {links.map((l) => (
              <li key={l.id}>
                <a href={`#${l.id}`}>{l.label}</a>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h4>Contact</h4>
          <ul className="footer-contact">
            <li>
              <a href={`mailto:${contact.email}`}>
                <span className="contact-icon">
                  <MailIcon />
                </span>
                <span>
                  <span className="contact-label">Email</span>
                  <span className="contact-value">{contact.email}</span>
                </span>
              </a>
            </li>
            <li>
              <a href={`https://wa.me/${contact.whatsapp.number}`} target="_blank" rel="noopener noreferrer">
                <span className="contact-icon">
                  <WhatsAppIcon />
                </span>
                <span>
                  <span className="contact-label">WhatsApp</span>
                  <span className="contact-value">{contact.whatsapp.display}</span>
                </span>
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="container footer-bottom">
        <DiamondRule />
        <div className="footer-bottom-row">
          <p>&copy; {year} RYZ. All rights reserved.</p>
          <p className="credit">
            Developed and designed by {footer.credit.name} (
            <a
              href={`https://wa.me/${footer.credit.phone.replace(/\D/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Message ${footer.credit.name} on WhatsApp`}
            >
              {footer.credit.phone}
            </a>
            )
          </p>
        </div>
      </div>
    </footer>
  );
}
