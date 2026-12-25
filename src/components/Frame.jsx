export default function Frame({ className = '', style, children }) {
  return (
    <div className={`frame ${className}`} style={style}>
      <span className="frame-corner tl" aria-hidden="true" />
      <span className="frame-corner tr" aria-hidden="true" />
      <span className="frame-corner bl" aria-hidden="true" />
      <span className="frame-corner br" aria-hidden="true" />
      <div className="frame-inner">{children}</div>
    </div>
  );
}
