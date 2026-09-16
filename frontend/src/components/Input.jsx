import "./components.css";

function Input({
  label,
  type = "text",
  name,
  value,
  onChange,
  placeholder = "",
  required = false,
  disabled = false,
  error = "",
}) {
  return (
    <div className="pp-input-group">
      {label && (
        <label className="pp-input-label" htmlFor={name}>
          {label}
        </label>
      )}

      <input
        id={name}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        className={`pp-input ${error ? "pp-input--error" : ""}`}
      />

      {error && <span className="pp-input-error">{error}</span>}
    </div>
  );
}

export default Input;