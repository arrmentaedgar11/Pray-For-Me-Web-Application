import "./TextArea.css";

function TextArea({
  id,
  name,
  value,
  placeholder = "",
  rows = 5,
  required = false,
  disabled = false,
  readOnly = false,
  onChange,
  className = "",
}) {
  return (
    <textarea
      id={id}
      name={name}
      value={value}
      placeholder={placeholder}
      rows={rows}
      required={required}
      disabled={disabled}
      readOnly={readOnly}
      onChange={onChange}
      className={`text-area ${className}`}
    />
  );
}

export default TextArea;