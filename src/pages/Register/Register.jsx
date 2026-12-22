// React
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";

// Reusable form components
import Button from "../../components/ui/Button/Button";
import FormField from "../../components/ui/FormField/FormField";
import Input from "../../components/ui/Input/Input";

// Supabase connection
import { supabase } from "../../lib/supabaseClient";

// Logo
import pray4meLogo from "../../assets/images/logos/pray4me-logo.png";

// Page styles
import "./Register.css";

function Register() {
  // Stores the registration form values
  const [form, setForm] = useState({
    displayName: "",
    email: "",
    dateOfBirth: "",
    password: "",
    confirmPassword: "",
    termsAccepted: false,
    privacyAccepted: false,
    disclaimerAccepted: false,
  });

  // Stores page messages and loading state
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Controls which document popup is open
  const [openDocument, setOpenDocument] = useState(null);

  // Popup reference
  const modalRef = useRef(null);

  // Closes popup when user clicks outside
  useEffect(() => {
    function handleOutsideClick(event) {
      if (
        openDocument &&
        modalRef.current &&
        !modalRef.current.contains(event.target)
      ) {
        setOpenDocument(null);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setOpenDocument(null);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [openDocument]);

  // Updates the form when the user types
  function handleChange(event) {
    const { name, value, type, checked } = event.target;

    setForm((currentForm) => ({
      ...currentForm,
      [name]: type === "checkbox" ? checked : value,
    }));

    // Clears old messages when the form changes
    if (error) {
      setError("");
    }

    if (successMessage) {
      setSuccessMessage("");
    }
  }

  // Checks whether the user is at least 18
  function isAtLeast18(dateOfBirth) {
    if (!dateOfBirth) {
      return false;
    }

    const today = new Date();
    const birthDate = new Date(dateOfBirth);

    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDifference = today.getMonth() - birthDate.getMonth();
    const dayDifference = today.getDate() - birthDate.getDate();

    if (
      monthDifference < 0 ||
      (monthDifference === 0 && dayDifference < 0)
    ) {
      age -= 1;
    }

    return age >= 18;
  }

  // Validates the form and creates the account
  async function handleSubmit(event) {
    event.preventDefault();

    const displayName = form.displayName.trim();
    const email = form.email.trim();

    // Makes sure all fields are completed
    if (
      !displayName ||
      !email ||
      !form.dateOfBirth ||
      !form.password ||
      !form.confirmPassword
    ) {
      setError("Please complete all required fields.");
      return;
    }

    // Checks the display name
    if (displayName.length < 2) {
      setError("Display name must be at least 2 characters.");
      return;
    }

    // Checks the age requirement
    if (!isAtLeast18(form.dateOfBirth)) {
      setError("You must be at least 18 years old to create an account.");
      return;
    }

    // Checks the password length
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    // Makes sure both passwords match
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    // Makes sure all acknowledgements are accepted
    if (!form.termsAccepted || !form.privacyAccepted || !form.disclaimerAccepted) {
      setError(
        "Please review and acknowledge the Terms of Use, Privacy Policy, and Community Disclaimers.",
      );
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
          date_of_birth: form.dateOfBirth,
        },
        emailRedirectTo: `${window.location.origin}/auth/confirm`,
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
      dateOfBirth: "",
      password: "",
      confirmPassword: "",
      termsAccepted: false,
      privacyAccepted: false,
      disclaimerAccepted: false,
    });
  }

  return (
    <main className="register-page">
      <section className="register-card">
        {/* App branding */}
        <div className="register-brand">
          <img
            src={pray4meLogo}
            alt="Pray For Me logo"
            className="register-brand-logo"
          />

          <p className="register-brand-tagline">Faith. Hope. Community.</p>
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
        <form className="register-form" onSubmit={handleSubmit} noValidate>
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
            label="Date of Birth"
            htmlFor="register-date-of-birth"
            helperText="You must be at least 18 years old to join."
            required
          >
            <Input
              id="register-date-of-birth"
              type="date"
              name="dateOfBirth"
              value={form.dateOfBirth}
              required
              disabled={loading}
              onChange={handleChange}
            />
          </FormField>

          <FormField
            label="Password"
            htmlFor="register-password"
            helperText="Use at least 8 characters."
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

          {/* Before You Join */}
          <section className="register-documents">
            <h2>Before You Join</h2>
            <p className="register-documents-description">
              Please review the following documents and acknowledge each one
              before creating your account.
            </p>

            <div className="register-document-actions">
              <button
                type="button"
                className="register-document-button"
                onClick={() => setOpenDocument("terms")}
              >
                View Terms of Use
              </button>

              <label className="register-checkbox">
                <input
                  type="checkbox"
                  name="termsAccepted"
                  checked={form.termsAccepted}
                  onChange={handleChange}
                  disabled={loading}
                />
                <span>I have read and agree to the Terms of Use.</span>
              </label>
            </div>

            <div className="register-document-actions">
              <button
                type="button"
                className="register-document-button"
                onClick={() => setOpenDocument("privacy")}
              >
                View Privacy Policy
              </button>

              <label className="register-checkbox">
                <input
                  type="checkbox"
                  name="privacyAccepted"
                  checked={form.privacyAccepted}
                  onChange={handleChange}
                  disabled={loading}
                />
                <span>I have read and acknowledge the Privacy Policy.</span>
              </label>
            </div>

            <div className="register-document-actions">
              <button
                type="button"
                className="register-document-button"
                onClick={() => setOpenDocument("disclaimers")}
              >
                View Community Disclaimers
              </button>

              <label className="register-checkbox">
                <input
                  type="checkbox"
                  name="disclaimerAccepted"
                  checked={form.disclaimerAccepted}
                  onChange={handleChange}
                  disabled={loading}
                />
                <span>
                  I have read and acknowledge the Community Disclaimers.
                </span>
              </label>
            </div>
          </section>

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

      {/* Terms of Use Popup */}
      {openDocument === "terms" && (
        <div className="register-modal-overlay">
          <div
            className="register-modal"
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="terms-title"
          >
            <div className="register-modal-header">
              <h3 id="terms-title">Terms of Use</h3>
              <button
                type="button"
                className="register-modal-close"
                onClick={() => setOpenDocument(null)}
                aria-label="Close Terms of Use"
              >
                ×
              </button>
            </div>

            <div className="register-modal-content">
              <p>
                <strong>Purpose.</strong> Pray For Me is a faith-based community
                where adults can share prayer requests and offer support and
                encouragement. Using the service does not guarantee that someone
                will pray for or respond to a request.
              </p>

              <p>
                <strong>Age and accounts.</strong> You must be at least 18 years
                old to use this platform. Provide accurate registration
                information, keep your account credentials secure, and use only
                accounts you are authorized to access.
              </p>

              <p>
                <strong>Community conduct.</strong> Treat others respectfully.
                Do not harass, threaten, impersonate, exploit, or post harmful,
                abusive, or unlawful content. Do not post content intended to
                shame, manipulate, or target other users.
              </p>

              <p>
                <strong>Prayer request content.</strong> You are responsible for
                the content you submit, including prayer requests, comments,
                profile information, and uploaded images. Avoid sharing private,
                confidential, or sensitive personal information about yourself or
                others unless you are comfortable doing so.
              </p>

              <p>
                <strong>Anonymous posting.</strong> If you choose to post
                anonymously, your name and profile image will be hidden from
                public request views where anonymity is applied. However, your
                account still exists internally for platform operation and
                security.
              </p>

              <p>
                <strong>No medical, legal, or crisis service.</strong> Pray For
                Me is a community support platform and is not a substitute for
                medical care, mental health treatment, legal advice, emergency
                services, or professional counseling.
              </p>

              <p>
                <strong>Availability.</strong> We may update, modify, limit, or
                discontinue features at any time. We do not guarantee
                uninterrupted access or permanent availability of any feature.
              </p>

              <p>
                <strong>Account action.</strong> We reserve the right to remove
                content, suspend accounts, or restrict access when necessary to
                protect the platform, its users, or compliance obligations.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Privacy Policy Popup */}
      {openDocument === "privacy" && (
        <div className="register-modal-overlay">
          <div
            className="register-modal"
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="privacy-title"
          >
            <div className="register-modal-header">
              <h3 id="privacy-title">Privacy Policy</h3>
              <button
                type="button"
                className="register-modal-close"
                onClick={() => setOpenDocument(null)}
                aria-label="Close Privacy Policy"
              >
                ×
              </button>
            </div>

            <div className="register-modal-content">
              <p>
                <strong>Information collected.</strong> Registration may include
                your display name, email address, date of birth, and
                authentication-related information. If you upload a profile
                picture or add profile information, that data may also be stored.
              </p>

              <p>
                <strong>How we use it.</strong> Your information is used to
                create and maintain your account, verify age eligibility, support
                prayer request features, enable notifications inside the app,
                secure the platform, and operate the service.
              </p>

              <p>
                <strong>Prayer and community activity.</strong> Requests,
                comments, saved items, prayer interactions, and notification
                activity may be stored so the application can function properly.
              </p>

              <p>
                <strong>Anonymous content.</strong> If you submit a request
                anonymously, the application is designed to hide your visible
                identity from public request views, while still retaining account
                association internally for system operation.
              </p>

              <p>
                <strong>Moderation and safety.</strong> Certain content and
                account information may be accessed by administrators for content
                management, moderation, abuse prevention, and platform safety.
              </p>

              <p>
                <strong>Email and notifications.</strong> At this stage, the app
                may support account-related communication and internal
                notifications. Future optional features may include email
                notifications or reminder messages.
              </p>

              <p>
                <strong>Security.</strong> Reasonable steps are taken to protect
                your account and stored data, but no internet-based service can
                guarantee absolute security.
              </p>

              <p>
                <strong>Your choice.</strong> You can choose what content to
                share and whether certain requests are posted anonymously. Please
                avoid posting information you would not want others to see.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Community Disclaimers Popup */}
      {openDocument === "disclaimers" && (
        <div className="register-modal-overlay">
          <div
            className="register-modal"
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="disclaimers-title"
          >
            <div className="register-modal-header">
              <h3 id="disclaimers-title">Community Disclaimers</h3>
              <button
                type="button"
                className="register-modal-close"
                onClick={() => setOpenDocument(null)}
                aria-label="Close Community Disclaimers"
              >
                ×
              </button>
            </div>

            <div className="register-modal-content">
              <p>
                <strong>Respectful faith community.</strong> Members may hold
                different backgrounds, experiences, or beliefs. Treat others with
                kindness, grace, and respect.
              </p>

              <p>
                <strong>No guaranteed responses.</strong> Posting a prayer
                request does not guarantee that other users will respond, comment,
                or pray for the request.
              </p>

              <p>
                <strong>Not professional advice.</strong> Content shared on Pray
                For Me is community-based encouragement and should not be relied
                on as medical, legal, psychiatric, financial, or emergency advice.
              </p>

              <p>
                <strong>Share carefully.</strong> Please use discretion when
                sharing personal information. Even in supportive spaces, it is
                important to protect your privacy and the privacy of others.
              </p>

              <p>
                <strong>Anonymous posting limitations.</strong> Anonymous posting
                helps limit public identity display, but it should not be treated
                as a guarantee of complete secrecy in every circumstance.
              </p>

              <p>
                <strong>Moderator action.</strong> Content may be reviewed,
                removed, or restricted if it appears unsafe, inappropriate,
                deceptive, harmful, or inconsistent with community standards.
              </p>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default Register;
