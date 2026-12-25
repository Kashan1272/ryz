export default function SectionHeading({ number, eyebrow, title, align = 'left' }) {
  return (
    <header className={`section-heading align-${align}`}>
      <div className="eyebrow">
        {number && <span className="eyebrow-num">{number}</span>}
        <span className="eyebrow-line" aria-hidden="true" />
        <span>{eyebrow}</span>
      </div>
      <h2>{title}</h2>
    </header>
  );
}
