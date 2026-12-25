import Reveal from './Reveal.jsx';
import SectionHeading from './SectionHeading.jsx';
import { pillars } from '../data/content.js';

export default function Pillars() {
  return (
    <section id="pillars" className="section section-alt">
      <div className="container">
        <Reveal>
          <SectionHeading number="02" eyebrow={pillars.eyebrow} title={pillars.title} />
        </Reveal>

        <div className="pillars">
          {pillars.items.map((p, i) => (
            <Reveal as="article" className="pillar" key={p.title} delay={140 * i}>
              <span className="pillar-numeral">{p.numeral}</span>
              <h3>{p.title}</h3>
              <p>{p.text}</p>
              <span className="pillar-bar" aria-hidden="true" />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
