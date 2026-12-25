import { marquee } from '../data/content.js';

export default function Marquee() {
  const row = [...marquee, ...marquee];

  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        {[0, 1].map((copy) => (
          <div className="marquee-group" key={copy}>
            {row.map((word, i) => (
              <span className="marquee-item" key={`${copy}-${i}`}>
                {word}
                <span className="marquee-diamond">&#9670;</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
