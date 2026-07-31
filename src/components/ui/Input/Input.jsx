import "./Input.css";

function Input({
  type = "text",
  name,
  id,
  value,
  placeholder = "",
  required = false,
  disabled = false,
  readOnly = false,
  autoComplete,
  onChange,
  className = "",
}) {
  return (
    <input
      type={type}
      name={name}
      id={id}
      value={value}
      placeholder={placeholder}
      required={required}
      disabled={disabled}
      readOnly={readOnly}
      autoComplete={autoComplete}
      onChange={onChange}
      className={`input ${className}`}
    />
  );
}

export default Input;