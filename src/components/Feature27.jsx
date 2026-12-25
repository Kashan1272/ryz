import logo from '../logo-mark.png';
import Reveal from './Reveal.jsx';
import Frame from './Frame.jsx';
import DiamondRule from './DiamondRule.jsx';
import { eventDetails, ryz27 } from '../data/content.js';

export default function Feature27() {
  return (
    <section id="ryz27" className="section">
      <div className="container narrow">
        <Reveal>
          <Frame className="feature">
            <p className="feature-title">{ryz27.title}</p>
            <img className="feature-crest" src={logo} alt="" />
            <h2 className="feature-heading">{ryz27.heading}</h2>
            <p className="feature-text">{ryz27.text}</p>
            <p className="feature-signoff">{ryz27.signoff}</p>
            <DiamondRule />
          </Frame>
        </Reveal>

        <div className="details">
          {eventDetails.map((d, i) => (
            <Reveal key={d.label} className="detail" delay={120 * i}>
              <span className="detail-label">{d.label}</span>
              <span className="detail-value">{d.value}</span>
              <span className="detail-note">{d.note}</span>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
