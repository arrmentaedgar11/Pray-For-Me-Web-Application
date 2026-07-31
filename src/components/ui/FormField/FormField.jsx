import "./FormField.css";

function FormField({
  label,
  htmlFor,
  helperText = "",
  error = "",
  required = false,
  children,
  className = "",
}) {
  return (
    <div className={`form-field ${className}`}>
      {label && (
        <label className="form-field-label" htmlFor={htmlFor}>
          {label}

          {required && (
            <span className="form-field-required" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}

      {children}

      {error ? (
        <p className="form-field-error" role="alert">
          {error}
        </p>
      ) : (
        helperText && (
          <p className="form-field-helper">
            {helperText}
          </p>
        )
      )}
    </div>
  );
}

export default FormField;