/** Labelled input/select/textarea with an inline error message. */
export default function Field({ id, label, error, as = 'input', options, optional, className = '', ...props }) {
  const Control = as;
  const describedBy = error ? `${id}-error` : undefined;

  return (
    <div className={`field ${error ? 'has-error' : ''} ${className}`}>
      <label htmlFor={id}>
        {label}
        {optional && <span className="field-optional">optional</span>}
      </label>
      {as === 'select' ? (
        <select id={id} name={id} aria-invalid={!!error} aria-describedby={describedBy} {...props}>
          {options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <Control id={id} name={id} aria-invalid={!!error} aria-describedby={describedBy} {...props} />
      )}
      {error && (
        <p className="field-error" id={describedBy}>
          {error}
        </p>
      )}
    </div>
  );
}
