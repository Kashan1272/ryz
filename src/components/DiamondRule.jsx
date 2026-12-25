export default function DiamondRule() {
  return (
    <div className="diamond-rule" aria-hidden="true">
      <svg viewBox="0 0 10 10">
        <polygon points="5,0 10,5 5,10 0,5" fill="currentColor" />
      </svg>
      <svg viewBox="0 0 10 10">
        <rect
          x="1.5"
          y="1.5"
          width="7"
          height="7"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          transform="rotate(45 5 5)"
        />
      </svg>
      <svg viewBox="0 0 10 10">
        <polygon points="5,0 10,5 5,10 0,5" fill="currentColor" />
      </svg>
    </div>
  );
}
