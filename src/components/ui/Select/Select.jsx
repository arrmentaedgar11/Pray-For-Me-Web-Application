import "./Select.css";

function Select({
  id,
  name,
  value,
  required = false,
  disabled = false,
  onChange,
  children,
  className = "",
}) {
  return (
    <select
      id={id}
      name={name}
      value={value}
      required={required}
      disabled={disabled}
      onChange={onChange}
      className={`select ${className}`}
    >
      {children}
    </select>
  );
}

export default Select;