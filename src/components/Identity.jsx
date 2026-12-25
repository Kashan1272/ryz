import Reveal from './Reveal.jsx';
import SectionHeading from './SectionHeading.jsx';
import { identity } from '../data/content.js';

export default function Identity() {
  return (
    <section id="identity" className="section">
      <div className="container split">
        <Reveal className="split-aside">
          <SectionHeading number="01" eyebrow={identity.eyebrow} title={identity.title} />
        </Reveal>

        <div className="split-body">
          {identity.paragraphs.map((p, i) => (
            <Reveal as="p" key={p} delay={120 * (i + 1)} className={i === 0 ? 'lead' : ''}>
              {p}
            </Reveal>
          ))}
        </div>
      </div>

      <div className="container">
        <Reveal as="blockquote" className="statement" delay={150}>
          <span className="statement-mark" aria-hidden="true">
            &ldquo;
          </span>
          <p>{identity.statement}</p>
        </Reveal>
      </div>
    </section>
  );
}
