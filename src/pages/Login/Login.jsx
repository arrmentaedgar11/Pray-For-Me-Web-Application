// React
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

// Reusable form components
import Button from "../../components/ui/Button/Button";
import FormField from "../../components/ui/FormField/FormField";
import Input from "../../components/ui/Input/Input";

// Supabase connection
import { supabase } from "../../lib/supabaseClient";

// Page styles
import "./Login.css";

function Login() {
  const navigate = useNavigate();
  const { state } = useLocation();

  // Stores the login form values
  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  // Stores the error message and loading state
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Updates the form when the user types
  function handleChange(event) {
    const { name, value } = event.target;

    setForm((currentForm) => ({
      ...currentForm,
      [name]: value,
    }));

    // Clears the old error
    if (error) {
      setError("");
    }
  }

  // Validates the form and signs the user in
  async function handleSubmit(event) {
    event.preventDefault();

    const email = form.email.trim();

    // Makes sure both fields are completed
    if (!email || !form.password) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);
    setError("");

    // Sends the login information to Supabase
    const { data, error: loginError } =
      await supabase.auth.signInWithPassword({
        email,
        password: form.password,
      });

    setLoading(false);

    // Shows the Supabase error if login fails
    if (loginError) {
      setError(loginError.message);
      return;
    }

    // Makes sure a session was created
    if (!data.session) {
      setError("Login was not completed. Please try again.");
      return;
    }

    // Sends the user to the dashboard
    navigate("/");
  }

  return (
    <main className="login-page">
      <section className="login-card">
        {/* App branding */}
        <div className="login-brand">
          <span className="login-brand-icon" aria-hidden="true">
            🙏
          </span>

          <div>
            <p className="login-brand-name">Pray For Me</p>
            <p className="login-brand-tagline">
              Faith. Hope. Community.
            </p>
          </div>
        </div>

        {/* Page heading */}
        <header className="login-header">
          <p className="login-eyebrow">Welcome Back</p>

          <h1>Login</h1>

          <p className="login-description">
            Sign in to continue sharing prayer requests and supporting
            the community.
          </p>
        </header>

        {/* Login form */}
        <form
          className="login-form"
          onSubmit={handleSubmit}
          noValidate
        >
          {state?.logoutWarning && (
            <p className="login-error" role="alert">
              You are signed out on this device. The server could not confirm
              that the session ended.
            </p>
          )}

          <FormField
            label="Email Address"
            htmlFor="login-email"
            required
          >
            <Input
              id="login-email"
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
            htmlFor="login-password"
            required
          >
            <Input
              id="login-password"
              type="password"
              name="password"
              value={form.password}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              disabled={loading}
              onChange={handleChange}
            />
          </FormField>

          {/* Login error */}
          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          {/* Password reset link */}
          <div className="login-options">
            <Link
              className="login-link"
              to="/forgot-password"
            >
              Forgot your password?
            </Link>
          </div>

          {/* Submit button */}
          <Button
            type="submit"
            className="login-submit-button"
            disabled={loading}
          >
            {loading ? "Signing In..." : "Login"}
          </Button>
        </form>

        {/* Register link */}
        <footer className="login-footer">
          <p>
            Don&apos;t have an account?{" "}
            <Link className="login-link" to="/register">
              Create an account
            </Link>
          </p>
        </footer>
      </section>
    </main>
  );
}

export default Login;
