// React
import { useState } from "react";
import { Link } from "react-router";

// Reusable form components
import Button from "../../components/ui/Button/Button";
import FormField from "../../components/ui/FormField/FormField";
import Input from "../../components/ui/Input/Input";

// Supabase connection
import { supabase } from "../../lib/supabaseClient";

// Page styles
import "./Register.css";

function Register() {
  // Stores the registration form values
  const [form, setForm] = useState({
    displayName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  // Stores page messages and loading state
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Updates the form when the user types
  function handleChange(event) {
    const { name, value } = event.target;

    setForm((currentForm) => ({
      ...currentForm,
      [name]: value,
    }));

    // Clears old messages when the form changes
    if (error) {
      setError("");
    }

    if (successMessage) {
      setSuccessMessage("");
    }
  }

  // Validates the form and creates the account
  async function handleSubmit(event) {
    event.preventDefault();

    const displayName = form.displayName.trim();
    const email = form.email.trim();

    // Makes sure all fields are completed
    if (!displayName || !email || !form.password || !form.confirmPassword) {
      setError("Please complete all required fields.");
      return;
    }

    // Checks the display name
    if (displayName.length < 2) {
      setError("Display name must be at least 2 characters.");
      return;
    }

    // Checks the password length
    if (form.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    // Makes sure both passwords match
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccessMessage("");

    // Creates the user through Supabase
    const { error: signUpError } = await supabase.auth.signUp({
      email,
      password: form.password,
      options: {
        data: {
          display_name: displayName,
        },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });

    setLoading(false);

    // Shows the Supabase error if signup fails
    if (signUpError) {
      setError(signUpError.message);
      return;
    }

    // Tells the user to verify their email
    setSuccessMessage(
      "Account created successfully. Check your email to verify your account before signing in.",
    );

    // Clears the form after signup
    setForm({
      displayName: "",
      email: "",
      password: "",
      confirmPassword: "",
    });
  }

  return (
    <main className="register-page">
      <section className="register-card">
        {/* App branding */}
        <div className="register-brand">
          <span className="register-brand-icon" aria-hidden="true">
            🙏
          </span>

          <div>
            <p className="register-brand-name">Pray For Me</p>
            <p className="register-brand-tagline">
              Faith. Hope. Community.
            </p>
          </div>
        </div>

        {/* Page heading */}
        <header className="register-header">
          <p className="register-eyebrow">Join the Community</p>

          <h1>Create Account</h1>

          <p className="register-description">
            Create an account to share prayer requests and support others
            through prayer.
          </p>
        </header>

        {/* Registration form */}
        <form
          className="register-form"
          onSubmit={handleSubmit}
          noValidate
        >
          <FormField
            label="Display Name"
            htmlFor="register-display-name"
            required
          >
            <Input
              id="register-display-name"
              type="text"
              name="displayName"
              value={form.displayName}
              placeholder="Enter your name"
              autoComplete="name"
              required
              disabled={loading}
              onChange={handleChange}
            />
          </FormField>

          <FormField
            label="Email Address"
            htmlFor="register-email"
            required
          >
            <Input
              id="register-email"
              type="email"
              name="email"
              value={form.email}
              placeholder="name@example.com"
              autoComplete="email"
              required
              disabled={loading}
              onChange={handleChange}
            />
          </FormField>

          <FormField
            label="Password"
            htmlFor="register-password"
            helperText="Use at least 6 characters."
            required
          >
            <Input
              id="register-password"
              type="password"
              name="password"
              value={form.password}
              placeholder="Create a password"
              autoComplete="new-password"
              required
              disabled={loading}
              onChange={handleChange}
            />
          </FormField>

          <FormField
            label="Confirm Password"
            htmlFor="register-confirm-password"
            required
          >
            <Input
              id="register-confirm-password"
              type="password"
              name="confirmPassword"
              value={form.confirmPassword}
              placeholder="Re-enter your password"
              autoComplete="new-password"
              required
              disabled={loading}
              onChange={handleChange}
            />
          </FormField>

          {/* Error and success messages */}
          {error && (
            <p className="register-error" role="alert">
              {error}
            </p>
          )}

          {successMessage && (
            <p className="register-success" role="status">
              {successMessage}
            </p>
          )}

          {/* Submit button */}
          <Button
            type="submit"
            className="register-submit-button"
            disabled={loading}
          >
            {loading ? "Creating Account..." : "Create Account"}
          </Button>
        </form>

        {/* Login link */}
        <footer className="register-footer">
          <p>
            Already have an account?{" "}
            <Link className="register-link" to="/login">
              Sign in
            </Link>
          </p>
        </footer>
      </section>
    </main>
  );
}

export default Register;