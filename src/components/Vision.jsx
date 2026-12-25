import logo from '../logo-mark.png';
import Reveal from './Reveal.jsx';
import SectionHeading from './SectionHeading.jsx';
import { vision } from '../data/content.js';

export default function Vision() {
  return (
    <section id="vision" className="section section-alt vision">
      <img className="vision-watermark" src={logo} alt="" aria-hidden="true" />
      <div className="container split">
        <Reveal className="split-aside">
          <SectionHeading number="03" eyebrow={vision.eyebrow} title={vision.title} />
        </Reveal>

        <div className="split-body">
          {vision.paragraphs.map((p, i) => (
            <Reveal as="p" key={p} delay={120 * (i + 1)} className={i === 0 ? 'lead' : ''}>
              {p}
            </Reveal>
          ))}
          <Reveal as="p" className="signature" delay={380}>
            {vision.signature}
          </Reveal>
        </div>
      </div>
    </section>
  );
}
