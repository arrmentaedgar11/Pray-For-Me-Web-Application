
import { useState } from "react";
import { Link } from "react-router";

// Supabase connection
import { supabase } from "../../lib/supabaseClient";

// Page styles
import "./AddRequest.css";

// Default form values
const initialFormData = {
  title: "",
  category: "",
  details: "",
  visibility: "public",
  scripture: "",
  anonymous: false,
};

// Existing database category slugs
const categories = [
  { value: "health", label: "Health" },
  { value: "family", label: "Family" },
  { value: "relationships", label: "Relationships" },
  { value: "work", label: "Work and Career" },
  { value: "finances", label: "Finances" },
  { value: "faith", label: "Faith and Spiritual Growth" },
  { value: "grief", label: "Grief and Loss" },
  { value: "other", label: "Other" },
];

// Reusable outline icons for the form
function FormIcon({ name, size = 21 }) {
  const icons = {
    title: (
      <>
        <path d="m4 20 4.5-1 11-11a2.1 2.1 0 0 0-3-3l-11 11L4 20Z" />
        <path d="m14.5 6.5 3 3" />
      </>
    ),
    category: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
    details: (
      <>
        <path d="M7 3h8l4 4v14H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
        <path d="M15 3v5h4M9 12h6M9 16h6" />
      </>
    ),
    globe: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
      </>
    ),
    lock: (
      <>
        <rect x="5" y="10" width="14" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </>
    ),
    book: (
      <>
        <path d="M12 6c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Z" />
        <path d="M12 6v15" />
      </>
    ),
    check: (
      <path d="m5 12 4 4L19 6" />
    ),
    shield: (
      <>
        <path d="M12 2 4 5v6c0 5 3.4 8.3 8 11 4.6-2.7 8-6 8-11V5l-8-3Z" />
        <path d="m8 12 3 3 5-6" />
      </>
    ),
    heart: (
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />
    ),
    users: (
      <>
        <circle cx="9" cy="8" r="3" />
        <circle cx="17" cy="9" r="2.5" />
        <path d="M3 20v-2a6 6 0 0 1 12 0v2" />
        <path d="M16 15a4.5 4.5 0 0 1 5 4.5V20" />
      </>
    ),
    bookmark: (
      <path d="M5 4h14v17l-7-4-7 4V4Z" />
    ),
    plus: (
      <path d="M12 5v14M5 12h14" />
    ),
    leaf: (
      <>
        <path d="M4 20C4 10 10 5 20 4c-1 10-6 16-16 16Z" />
        <path d="M4 20c3-6 7-9 13-12" />
      </>
    ),
  };

  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name] || icons.heart}
    </svg>
  );
}

// Displays an icon beside a form section
function FieldIcon({ name }) {
  return (
    <span className="add-request-field-icon">
      <FormIcon name={name} />
    </span>
  );
}

function AddRequest() {
  // Stores form values and messages
  const [formData, setFormData] = useState(initialFormData);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Updates the form and live preview
  function handleChange(event) {
    const { name, value, type, checked } = event.target;

    setFormData((currentFormData) => ({
      ...currentFormData,
      [name]: type === "checkbox" ? checked : value,
    }));

    setErrors((currentErrors) => ({
      ...currentErrors,
      [name]: "",
    }));

    setSubmitError("");
    setSuccessMessage("");
  }

  // Checks the form before submitting
  function validateForm() {
    const validationErrors = {};

    const title = formData.title.trim();
    const details = formData.details.trim();
    const scripture = formData.scripture.trim();

    if (!title) {
      validationErrors.title = "Please enter a request title.";
    } else if (title.length < 5 || title.length > 120) {
      validationErrors.title =
        "The request title must be between 5 and 120 characters.";
    }

    if (!formData.category) {
      validationErrors.category = "Please select a category.";
    }

    if (!details) {
      validationErrors.details =
        "Please enter the prayer request details.";
    } else if (details.length < 20 || details.length > 5000) {
      validationErrors.details =
        "Prayer details must be between 20 and 5000 characters.";
    }

    if (!["public", "private"].includes(formData.visibility)) {
      validationErrors.visibility =
        "Please select a visibility option.";
    }

    if (scripture.length > 150) {
      validationErrors.scripture =
        "The scripture reference must be 150 characters or fewer.";
    }

    return validationErrors;
  }

  // Saves the prayer request to Supabase
  async function handleSubmit(event) {
    event.preventDefault();

    if (loading) return;

    const validationErrors = validateForm();

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setLoading(true);
    setSubmitError("");
    setSuccessMessage("");

    try {
      // Gets the logged-in user
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) {
        setSubmitError(
          "Please log in before submitting a request."
        );
        return;
      }

      // Finds the selected active category
      const { data: category, error: categoryError } =
        await supabase
          .from("categories")
          .select("id")
          .eq("slug", formData.category)
          .eq("is_active", true)
          .single();

      if (categoryError || !category) {
        setSubmitError(
          "Unable to find the selected category."
        );
        return;
      }

      // Saves the request to the database
      const { error: insertError } = await supabase
        .from("prayer_requests")
        .insert({
          user_id: userData.user.id,
          category_id: category.id,
          title: formData.title.trim(),
          details: formData.details.trim(),
          visibility: formData.visibility,
          scripture: formData.scripture.trim() || null,
          is_anonymous: formData.anonymous,
        });

      if (insertError) {
        console.error(
          "Request submission failed:",
          insertError
        );

        setSubmitError(
          "Unable to save your request. Please try again."
        );
        return;
      }

      // Clears the form after a successful submission
      setFormData({ ...initialFormData });
      setErrors({});
      setSuccessMessage(
        "Your prayer request was submitted successfully."
      );
    } catch (error) {
      console.error(
        "Unexpected submission error:",
        error
      );

      setSubmitError(
        "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  // Values used only to show the live preview
  const selectedCategory = categories.find(
    (category) => category.value === formData.category
  );

  const previewTitle =
    formData.title.trim() || "Your prayer request title";

  const previewDetails =
    formData.details.trim() ||
    "Your prayer request details will appear here as you type.";

  const previewCategory =
    selectedCategory?.label || "Category";

  const previewScripture = formData.scripture.trim();

  return (
    <section className="add-request-page">
      {/* Main heading */}
      <header className="add-request-header">
        <div>
          <h1>Add Prayer Request</h1>

          <p className="add-request-description">
            Share your request with the community and let
            others pray with you.
          </p>
        </div>
      </header>

      <div className="add-request-layout">
        {/* Left column */}
        <div className="add-request-main">
          <form
            className="add-request-form"
            onSubmit={handleSubmit}
            noValidate
          >
            {/* Request Title */}
            <div className="add-request-form-row">
              <div className="add-request-field-heading">
                <FieldIcon name="title" />

                <div>
                  <label htmlFor="title">
                    Request Title
                    <span className="add-request-required">
                      *
                    </span>
                  </label>

                  <p>
                    Give your request a short,
                    descriptive title.
                  </p>
                </div>
              </div>

              <div className="add-request-field-control">
                <input
                  type="text"
                  id="title"
                  name="title"
                  value={formData.title}
                  maxLength={120}
                  placeholder="e.g., Healing for my mom"
                  required
                  disabled={loading}
                  aria-invalid={Boolean(errors.title)}
                  aria-describedby={
                    errors.title ? "title-error" : undefined
                  }
                  onChange={handleChange}
                />

                <div className="add-request-field-footer">
                  <span>
                    {formData.title.length}/120
                  </span>
                </div>

                {errors.title && (
                  <p
                    id="title-error"
                    className="add-request-field-error"
                    role="alert"
                  >
                    {errors.title}
                  </p>
                )}
              </div>
            </div>

            {/* Category */}
            <div className="add-request-form-row">
              <div className="add-request-field-heading">
                <FieldIcon name="category" />

                <div>
                  <label htmlFor="category">
                    Category
                    <span className="add-request-required">
                      *
                    </span>
                  </label>

                  <p>
                    Choose the category that best
                    fits your request.
                  </p>
                </div>
              </div>

              <div className="add-request-field-control">
                <select
                  id="category"
                  name="category"
                  value={formData.category}
                  required
                  disabled={loading}
                  aria-invalid={Boolean(errors.category)}
                  aria-describedby={
                    errors.category
                      ? "category-error"
                      : undefined
                  }
                  onChange={handleChange}
                >
                  <option value="">
                    Select a category
                  </option>

                  {categories.map((category) => (
                    <option
                      key={category.value}
                      value={category.value}
                    >
                      {category.label}
                    </option>
                  ))}
                </select>

                {errors.category && (
                  <p
                    id="category-error"
                    className="add-request-field-error"
                    role="alert"
                  >
                    {errors.category}
                  </p>
                )}
              </div>
            </div>

            {/* Prayer Details */}
            <div className="add-request-form-row">
              <div className="add-request-field-heading">
                <FieldIcon name="details" />

                <div>
                  <label htmlFor="details">
                    Prayer Details
                    <span className="add-request-required">
                      *
                    </span>
                  </label>

                  <p>
                    Share more details so others
                    can pray with you.
                  </p>
                </div>
              </div>

              <div className="add-request-field-control">
                <textarea
                  id="details"
                  name="details"
                  value={formData.details}
                  maxLength={5000}
                  placeholder="Write your prayer request in detail..."
                  rows={5}
                  required
                  disabled={loading}
                  aria-invalid={Boolean(errors.details)}
                  aria-describedby={
                    errors.details
                      ? "details-error"
                      : undefined
                  }
                  onChange={handleChange}
                />

                <div className="add-request-field-footer">
                  <span>
                    {formData.details.length}/5000
                  </span>
                </div>

                {errors.details && (
                  <p
                    id="details-error"
                    className="add-request-field-error"
                    role="alert"
                  >
                    {errors.details}
                  </p>
                )}
              </div>
            </div>

            {/* Visibility Settings */}
            <div className="add-request-form-row">
              <div className="add-request-field-heading">
                <FieldIcon name="globe" />

                <div>
                  <p className="add-request-field-label">
                    Visibility Settings
                    <span className="add-request-required">
                      *
                    </span>
                  </p>

                  <p>
                    Choose who can see and
                    pray for your request.
                  </p>
                </div>
              </div>

              <div className="add-request-field-control">
                <div
                  className="add-request-visibility-options"
                  role="group"
                  aria-label="Prayer request visibility"
                >
                  <label
                    className={`add-request-visibility-option${
                      formData.visibility === "public"
                        ? " is-selected"
                        : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="visibility"
                      value="public"
                      checked={formData.visibility === "public"}
                      disabled={loading}
                      onChange={handleChange}
                    />

                    <FormIcon name="globe" />

                    <span className="add-request-visibility-copy">
                      <strong>Public</strong>
                      <small>Visible to everyone</small>
                    </span>

                    <span className="add-request-radio-indicator" />
                  </label>

                  <label
                    className={`add-request-visibility-option${
                      formData.visibility === "private"
                        ? " is-selected"
                        : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="visibility"
                      value="private"
                      checked={formData.visibility === "private"}
                      disabled={loading}
                      onChange={handleChange}
                    />

                    <FormIcon name="lock" />

                    <span className="add-request-visibility-copy">
                      <strong>Private</strong>
                      <small>Only visible to you</small>
                    </span>

                    <span className="add-request-radio-indicator" />
                  </label>
                </div>

                {errors.visibility && (
                  <p
                    className="add-request-field-error"
                    role="alert"
                  >
                    {errors.visibility}
                  </p>
                )}
              </div>
            </div>

            {/* Optional Scripture */}
            <div className="add-request-form-row">
              <div className="add-request-field-heading">
                <FieldIcon name="book" />

                <div>
                  <label htmlFor="scripture">
                    Optional Scripture
                  </label>

                  <p>
                    Add a Bible verse that
                    encourages you.
                  </p>
                </div>
              </div>

              <div className="add-request-field-control">
                <input
                  type="text"
                  id="scripture"
                  name="scripture"
                  value={formData.scripture}
                  maxLength={150}
                  placeholder="e.g., Philippians 4:6–7"
                  disabled={loading}
                  aria-invalid={Boolean(errors.scripture)}
                  aria-describedby={
                    errors.scripture
                      ? "scripture-error"
                      : undefined
                  }
                  onChange={handleChange}
                />

                <p className="add-request-field-hint">
                  Leave blank if you prefer.
                </p>

                {errors.scripture && (
                  <p
                    id="scripture-error"
                    className="add-request-field-error"
                    role="alert"
                  >
                    {errors.scripture}
                  </p>
                )}
              </div>
            </div>

            {/* Anonymous posting */}
            <div className="add-request-form-row">
              <div className="add-request-field-heading">
                <FieldIcon name="shield" />

                <div>
                  <p className="add-request-field-label">
                    Privacy
                  </p>

                  <p>
                    Decide whether your name
                    appears with your request.
                  </p>
                </div>
              </div>

              <div className="add-request-field-control">
                <label className="anonymous-option">
                  <input
                    type="checkbox"
                    name="anonymous"
                    checked={formData.anonymous}
                    disabled={loading}
                    onChange={handleChange}
                  />

                  <span>
                    <strong>Post anonymously</strong>
                    <small>
                      Your name will not appear with
                      this prayer request.
                    </small>
                  </span>
                </label>
              </div>
            </div>

            {/* Submission Confirmation */}
            <div className="add-request-form-row">
              <div className="add-request-field-heading">
                <FieldIcon name="check" />

                <div>
                  <p className="add-request-field-label">
                    Submission Confirmation
                  </p>

                  <p>
                    You'll see a confirmation
                    after submitting.
                  </p>
                </div>
              </div>

              <div className="add-request-field-control">
                <div className="add-request-confirmation">
                  <FormIcon name="shield" size={24} />

                  <p>
                    Your request will be saved securely.
                    Public requests can be shared with
                    the prayer community. Private requests
                    remain visible only to you.
                  </p>
                </div>
              </div>
            </div>

            {/* Error and success messages */}
            {submitError && (
              <p
                role="alert"
                className="add-request-error"
              >
                {submitError}
              </p>
            )}

            {successMessage && (
              <div
                role="status"
                className="add-request-success"
              >
                <strong>{successMessage}</strong>
                <p>
                  You can view your request from
                  your Profile or browse the community.
                </p>
                <Link to="/profile">
                  Go to Profile →
                </Link>
              </div>
            )}

            {/* Submit button */}
            <div className="add-request-actions">
              <button
                type="submit"
                className="add-request-submit-button"
                disabled={loading}
              >
                <span className="add-request-submit-icon">
                  <FormIcon name="plus" size={18} />
                </span>

                {loading
                  ? "Submitting..."
                  : "Submit Prayer Request"}
              </button>
            </div>

            <p className="add-request-form-reminder">
              <FormIcon name="lock" size={13} />
              Share only information you're
              comfortable posting.
            </p>
          </form>
        </div>

        {/* Right column */}
        <aside className="add-request-sidebar">
          {/* Live Preview */}
          <section className="add-request-side-card">
            <h2>Live Preview</h2>

            <p className="add-request-side-description">
              This is how your request will appear
              to others when shared publicly.
            </p>

            <div className="add-request-preview">
              <div className="add-request-preview-heading">
                <span className="add-request-preview-icon">
                  <FormIcon name="heart" size={27} />
                </span>

                <span className="add-request-preview-category">
                  {previewCategory}
                </span>
              </div>

              <h3>{previewTitle}</h3>

              <p className="add-request-preview-details">
                {previewDetails}
              </p>

              <div className="add-request-preview-meta">
                <div>
                  <FormIcon
                    name={
                      formData.visibility === "public"
                        ? "globe"
                        : "lock"
                    }
                    size={16}
                  />

                  <span>
                    {formData.visibility === "public"
                      ? "Public"
                      : "Private"}
                  </span>
                </div>

                <div>
                  <FormIcon name="users" size={16} />
                  <span>0 praying</span>
                </div>

                {formData.anonymous && (
                  <div>
                    <FormIcon name="shield" size={16} />
                    <span>Anonymous</span>
                  </div>
                )}

                <div className="add-request-preview-save">
                  <FormIcon name="bookmark" size={16} />
                  <span>Save</span>
                </div>
              </div>

              {previewScripture && (
                <div className="add-request-preview-scripture">
                  <div>
                    <FormIcon name="leaf" size={17} />
                    <strong>Scripture</strong>
                  </div>

                  <p>{previewScripture}</p>
                </div>
              )}
            </div>

            {formData.visibility === "private" && (
              <p className="add-request-preview-private-note">
                Private requests will not appear
                in the public community feed.
              </p>
            )}
          </section>

          {/* Tips card */}
          <section className="add-request-side-card add-request-tips">
            <h2>
              <FormIcon name="leaf" size={20} />
              Tips for a Great Request
            </h2>

            <ul>
              <li>
                <FormIcon name="check" size={17} />
                <span>
                  Be specific so others know
                  how to pray.
                </span>
              </li>

              <li>
                <FormIcon name="check" size={17} />
                <span>
                  Include details that provide context.
                </span>
              </li>

              <li>
                <FormIcon name="check" size={17} />
                <span>
                  Keep your request respectful
                  and encouraging.
                </span>
              </li>

              <li>
                <FormIcon name="check" size={17} />
                <span>
                  Add a scripture for extra strength.
                </span>
              </li>

              <li>
                <FormIcon name="check" size={17} />
                <span>
                  Protect personal information,
                  especially when posting publicly.
                </span>
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </section>
  );
}

export default AddRequest;
