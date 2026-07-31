import { useState } from "react";
import { Link, useNavigate } from "react-router";

import Input from "../../components/ui/Input/Input";
import Button from "../../components/ui/Button/Button";
import FormField from "../../components/ui/FormField/FormField";

import { supabase } from "../../lib/supabaseClient";

function Login() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((currentForm) => ({
      ...currentForm,
      [name]: value,
    }));

    if (error) {
      setError("");
    }
  };

  const handleSubmit = async (event) => {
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
  };

  return (
    <section>
      <h1>Login</h1>
      <p>Welcome back to Pray For Me.</p>

      <form onSubmit={handleSubmit}>
        <FormField
          label="Email"
          htmlFor="login-email"
          required
        >
          <Input
            id="login-email"
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            placeholder="name@example.com"
            autoComplete="email"
            required
            disabled={loading}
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
            onChange={handleChange}
            placeholder="Enter your password"
            autoComplete="current-password"
            required
            disabled={loading}
          />
        </FormField>

        {error && (
          <p role="alert">
            {error}
          </p>
        )}

        <Button type="submit" disabled={loading}>
          {loading ? "Signing In..." : "Login"}
        </Button>
      </form>

      <p>
        <Link to="/forgot-password">
          Forgot your password?
        </Link>
      </p>

      <p>
        Don&apos;t have an account?{" "}
        <Link to="/register">
          Create an account
        </Link>
      </p>
    </section>
  );
}

export default Login;