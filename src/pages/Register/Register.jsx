import { useState } from "react";
import { useNavigate } from "react-router";

import Input from "../../components/ui/Input/Input";
import Button from "../../components/ui/Button/Button";
import FormField from "../../components/ui/FormField/FormField";

import { supabase } from "../../lib/supabaseClient";

function Register() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    displayName: "",
    email: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setLoading(true);

    const { error } = await supabase.auth.signUp({
  email: form.email.trim(),
  password: form.password,
  options: {
    data: {
      display_name: form.displayName.trim(),
    },
    emailRedirectTo: `${window.location.origin}/login`,
  },
});

    setLoading(false);

    if (error) {
      alert(error.message);
      return;
    }

    alert("Account created! Please check your email to verify your account.");

    navigate("/login");
  };

  return (
    <section>
      <h1>Create Account</h1>
      <p>Come Pray with Us!</p>

      <form onSubmit={handleSubmit}>

        <FormField label="Display Name">
          <Input
            name="displayName"
            value={form.displayName}
            onChange={handleChange}
            placeholder="John"
          />
        </FormField>

        <FormField label="Email">
          <Input
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            placeholder="name@example.com"
          />
        </FormField>

        <FormField label="Password">
          <Input
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            placeholder="Enter password"
          />
        </FormField>

        <Button type="submit" disabled={loading}>
          {loading ? "Creating Account..." : "Create Account"}
        </Button>

      </form>
    </section>
  );
}

export default Register;