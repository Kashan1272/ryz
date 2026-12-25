import { useRef } from 'react';
import logo from '../logo-mark.png';
import DiamondRule from './DiamondRule.jsx';
import useReveal from '../hooks/useReveal.js';
import { hero } from '../data/content.js';

/** Crest that tilts toward the pointer on hover (skipped for touch / reduced motion). */
function Crest() {
  const ref = useRef(null);

  const move = (e) => {
    if (e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = ref.current;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--rx', `${(-y * 16).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(x * 18).toFixed(2)}deg`);
    el.style.setProperty('--mx', `${((x + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${((y + 0.5) * 100).toFixed(1)}%`);
    el.classList.add('is-tilting');
  };

  const leave = () => {
    const el = ref.current;
    el.classList.remove('is-tilting');
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };

  return (
    <div className="hero-crest-wrap" ref={ref} onPointerMove={move} onPointerLeave={leave}>
      <div className="hero-crest-tilt">
        <img
          className="hero-crest"
          src={logo}
          alt="RYZ crest: a fort wreathed in laurel above the words Royalty Meets Rhythm"
        />
        <span className="hero-crest-shine" aria-hidden="true" />
      </div>
    </div>
  );
}

/** Moves the gold light across the whole intro background with the mouse. */
function trackLight(e) {
  if (e.pointerType !== 'mouse') return;
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty('--hx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
  el.style.setProperty('--hy', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
  el.classList.add('is-lit');
}

export default function Hero() {
  // Replays the intro animation whenever you scroll back up to it.
  const [ref, inView] = useReveal(0.25);

  return (
    <section
      ref={ref}
      className={`hero ${inView ? 'is-in' : ''}`}
      aria-labelledby="hero-title"
      onPointerMove={trackLight}
      onPointerLeave={(e) => e.currentTarget.classList.remove('is-lit')}
    >
      <div className="hero-glow" aria-hidden="true" />
      <div className="hero-light" aria-hidden="true" />
      <div className="hero-grain" aria-hidden="true" />
      <div className="container hero-inner">
        <div className="hero-copy">
          <p className="hero-eyebrow anim-up" style={{ animationDelay: '200ms' }}>
            {hero.eyebrow}
          </p>
          <h1 id="hero-title" className="hero-title anim-up" style={{ animationDelay: '350ms' }}>
            {hero.title}
          </h1>
          <p className="hero-subtitle anim-up" style={{ animationDelay: '500ms' }}>
            {hero.subtitle}
          </p>
          <p className="hero-lead anim-up" style={{ animationDelay: '650ms' }}>
            {hero.lead}
          </p>

          <div className="hero-actions anim-up" style={{ animationDelay: '800ms' }}>
            <a className="btn" href="#identity">
              Discover RYZ
            </a>
            <a className="btn btn-ghost" href="#ryz27">
              RYZ&rsquo;27
            </a>
          </div>

          <div className="anim-up" style={{ animationDelay: '950ms' }}>
            <DiamondRule />
          </div>
        </div>

        <Crest />
      </div>

      <a className="scroll-cue" href="#identity" aria-label="Scroll to Organisational Identity">
        <span />
      </a>
    </section>
  );
}
