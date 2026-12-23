
// React
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

// Reusable form components
import Button from "../../components/ui/Button/Button";
import FormField from "../../components/ui/FormField/FormField";
import Input from "../../components/ui/Input/Input";

// Supabase connection
import { browserAuthStorage, supabase } from "../../lib/supabaseClient";

// Official Pray4Me logo
import pray4meLogo from "../../assets/images/logos/pray4me-logo.png";

// Page styles
import "./Login.css";

function Login() {
  const navigate = useNavigate();
  const { state } = useLocation();

  const [accountDeleted, setAccountDeleted] = useState(false);

  useEffect(() => {
    if (browserAuthStorage.consumeDeletionNotice()) {
      setAccountDeleted(true);
    }
  }, []);

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((currentForm) => ({
      ...currentForm,
      [name]: value,
    }));

    if (error) {
      setError("");
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const email = form.email.trim();

    if (!email || !form.password) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);
    setError("");

    const { data, error: loginError } =
      await supabase.auth.signInWithPassword({
        email,
        password: form.password,
      });

    setLoading(false);

    if (loginError) {
      setError(loginError.message);
      return;
    }

    if (!data.session) {
      setError("Login was not completed. Please try again.");
      return;
    }

    navigate("/");
  }

  return (
    <main className="login-page">
      <section className="login-card">

        {/* Official Pray4Me branding */}
        <div className="login-brand">
          <img
            src={pray4meLogo}
            alt="Pray4Me"
            className="login-brand-logo"
          />

          <p className="login-brand-tagline">
            Faith. Hope. Community.
          </p>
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
          {accountDeleted && (
            <p className="login-description" role="status">
              Your account has been permanently deleted.
            </p>
          )}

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

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          <div className="login-options">
            <Link
              className="login-link"
              to="/forgot-password"
            >
              Forgot your password?
            </Link>
          </div>

          <Button
            type="submit"
            className="login-submit-button"
            disabled={loading}
          >
            {loading ? "Signing In..." : "Login"}
          </Button>
        </form>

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
