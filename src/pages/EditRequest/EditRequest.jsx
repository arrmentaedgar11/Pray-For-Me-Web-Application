
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { supabase } from "../../lib/supabaseClient";

import "./EditRequest.css";

const initialFormData = {
  title: "",
  category: "",
  details: "",
  visibility: "public",
  scripture: "",
  anonymous: false,
};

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

// Reusable outline icons matching Add Request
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
    check: <path d="m5 12 4 4L19 6" />,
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
    leaf: (
      <>
        <path d="M4 20C4 10 10 5 20 4c-1 10-6 16-16 16Z" />
        <path d="M4 20c3-6 7-9 13-12" />
      </>
    ),
    save: (
      <>
        <path d="M4 3h14l3 3v15H3V3h1Z" />
        <path d="M7 3v7h10V3M7 21v-8h10v8" />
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

function FieldIcon({ name }) {
  return (
    <span className="edit-request-field-icon">
      <FormIcon name={name} />
    </span>
  );
}

function EditRequest() {
  const { requestId } = useParams();
  const navigate = useNavigate();

  // Existing request and form values
  const [formData, setFormData] = useState(initialFormData);
  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [verifiedOwnerId, setVerifiedOwnerId] = useState(null);
  const [existingRequest, setExistingRequest] = useState(null);

  // Form validation and saving
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    // Loads only the signed-in owner's request
    async function loadRequest() {
      setPageLoading(true);
      setPageError("");
      setVerifiedOwnerId(null);
      setExistingRequest(null);
      setFormData({ ...initialFormData });
      setErrors({});
      setSubmitError("");

      try {
        const { data: userData, error: userError } =
          await supabase.auth.getUser();

        if (!active) return;

        if (userError || !userData.user) {
          setPageError("Please log in to edit your request.");
          return;
        }

        // Ask the database to verify ownership without revealing user_id.
        // The RPC checks auth.uid() against the request owner on the server.
        const { data: isOwner, error: ownershipError } = await supabase
          .rpc("is_prayer_request_owner", { target_request_id: requestId });

        if (!active) return;

        if (ownershipError) {
          console.error("Unable to verify ownership:", ownershipError);
          setPageError("Unable to verify request ownership.");
          return;
        }

        if (!isOwner) {
          setPageError("This request was not found or does not belong to your account.");
          return;
        }

        const { data, error: requestError } =
          await supabase
            .from("prayer_requests")
            .select(`
              id,
              title,
              details,
              visibility,
              scripture,
              is_anonymous,
              status,
              archive_at,
              prayed_count,
              created_at,
              categories (
                slug,
                name
              )
            `)
            .eq("id", requestId)
            .maybeSingle();

        if (!active) return;

        if (requestError) {
          console.error(
            "Unable to load request:",
            requestError
          );
          setPageError(
            "Unable to load this prayer request."
          );
          return;
        }

        if (!data) {
          setPageError(
            "This request was not found or does not belong to your account."
          );
          return;
        }

        if (!data.categories?.slug) {
          setPageError(
            "Unable to load the request's category."
          );
          return;
        }

        // Archived and expired requests are read-only
        const canEdit =
          ["active", "answered"].includes(data.status) &&
          new Date(data.archive_at).getTime() > Date.now();

        if (!canEdit) {
          setPageError(
            "This prayer request is archived or has expired and can no longer be edited. Its prayer history is preserved."
          );
          return;
        }

        setExistingRequest(data);
        setVerifiedOwnerId(userData.user.id);

        // Pre-fills the form with the current values
        setFormData({
          title: data.title ?? "",
          category: data.categories.slug,
          details: data.details ?? "",
          visibility: data.visibility ?? "public",
          scripture: data.scripture ?? "",
          anonymous: Boolean(data.is_anonymous),
        });
      } catch (err) {
        if (!active) return;

        console.error(
          "Edit request loading error:",
          err
        );
        setPageError(
          "Something went wrong while loading the request."
        );
      } finally {
        if (active) {
          setPageLoading(false);
        }
      }
    }

    loadRequest();

    return () => {
      active = false;
    };
  }, [requestId]);

  // Updates the form and its live preview
  function handleChange(event) {
    const { name, value, type, checked } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));

    setErrors((current) => ({
      ...current,
      [name]: "",
    }));

    setSubmitError("");
  }

  // Validates the form before saving changes
  function validateForm() {
    const validationErrors = {};

    const title = formData.title.trim();
    const details = formData.details.trim();
    const scripture = formData.scripture.trim();

    if (!title) {
      validationErrors.title =
        "Please enter a request title.";
    } else if (title.length < 5 || title.length > 120) {
      validationErrors.title =
        "The request title must be between 5 and 120 characters.";
    }

    if (!formData.category) {
      validationErrors.category =
        "Please select a category.";
    }

    if (!details) {
      validationErrors.details =
        "Please enter the prayer request details.";
    } else if (
      details.length < 20 ||
      details.length > 5000
    ) {
      validationErrors.details =
        "Prayer details must be between 20 and 5000 characters.";
    }

    if (
      !["public", "private"].includes(formData.visibility)
    ) {
      validationErrors.visibility =
        "Please select a visibility option.";
    }

    if (scripture.length > 150) {
      validationErrors.scripture =
        "The scripture reference must be 150 characters or fewer.";
    }

    return validationErrors;
  }

  // Updates only editable fields in Supabase
  async function handleSubmit(event) {
    event.preventDefault();

    if (
      saving ||
      pageLoading ||
      !verifiedOwnerId ||
      !existingRequest
    ) {
      return;
    }

    if (
      new Date(existingRequest.archive_at).getTime() <=
      Date.now()
    ) {
      setSubmitError(
        "This request has expired and can no longer be edited."
      );
      return;
    }

    const validationErrors = validateForm();

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSaving(true);
    setSubmitError("");
    setErrors({});

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (
        userError ||
        !userData.user ||
        userData.user.id !== verifiedOwnerId
      ) {
        setSubmitError(
          "You are not authorized to edit this request."
        );
        return;
      }

      // Looks up the selected active category
      const { data: category, error: categoryError } =
        await supabase
          .from("categories")
          .select("id")
          .eq("slug", formData.category)
          .eq("is_active", true)
          .maybeSingle();

      if (categoryError || !category) {
        setSubmitError(
          "Unable to find the selected category."
        );
        return;
      }

      // Does not change status, prayer count or archive_at
      const { data, error: updateError } =
        await supabase
          .from("prayer_requests")
          .update({
            category_id: category.id,
            title: formData.title.trim(),
            details: formData.details.trim(),
            visibility: formData.visibility,
            scripture:
              formData.scripture.trim() || null,
            is_anonymous: formData.anonymous,
          })
          .eq("id", requestId)
          // Ownership is enforced by the database UPDATE RLS policy.
          .in("status", ["active", "answered"])
          .gt("archive_at", new Date().toISOString())
          .select("id")
          .maybeSingle();

      if (updateError) {
        console.error(
          "Unable to update request:",
          updateError
        );

        setSubmitError(
          "Unable to update your prayer request. Please try again."
        );
        return;
      }

      if (!data) {
        setSubmitError(
          "This request could not be updated. It may have expired or changed. Please reload and try again."
        );
        return;
      }

      // Opens the updated prayer request
      navigate(`/requests/${data.id}`, {
        replace: true,
      });
    } catch (err) {
      console.error(
        "Unexpected request update error:",
        err
      );

      setSubmitError(
        "Something went wrong. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  // Format the existing creation date for the preview
  function formatDate(date) {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  // Derived preview values
  const selectedCategory = categories.find(
    (category) => category.value === formData.category
  );

  const previewTitle =
    formData.title.trim() ||
    "Your prayer request title";

  const previewDetails =
    formData.details.trim() ||
    "Your prayer request details will appear here as you type.";

  const previewCategory =
    selectedCategory?.label || "Category";

  const previewScripture =
    formData.scripture.trim();

  const prayerCount =
    existingRequest?.prayed_count ?? 0;

  if (pageLoading) {
    return (
      <section className="edit-request-page">
        <p
          className="edit-request-loading"
          role="status"
        >
          Loading prayer request...
        </p>
      </section>
    );
  }

  if (pageError) {
    return (
      <section className="edit-request-page">
        <div
          className="edit-request-page-error"
          role="alert"
        >
          <h1>Unable to Edit Request</h1>

          <p>{pageError}</p>

          <Link to="/profile">
            Return to Profile
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="edit-request-page">
      {/* Heading */}
      <header className="edit-request-header">
        <Link
          to="/profile"
          className="edit-request-back"
        >
          ← Back to Profile
        </Link>

        <h1>Edit Prayer Request</h1>

        <p className="edit-request-description">
          Update your prayer request while keeping its
          existing prayer history and status.
        </p>
      </header>

      <div className="edit-request-layout">
        {/* Main form */}
        <div className="edit-request-main">
          <form
            className="edit-request-form"
            onSubmit={handleSubmit}
            noValidate
          >
            {/* Request Title */}
            <div className="edit-request-form-row">
              <div className="edit-request-field-heading">
                <FieldIcon name="title" />

                <div>
                  <label htmlFor="title">
                    Request Title
                    <span className="edit-request-required">
                      *
                    </span>
                  </label>

                  <p>
                    Give your request a short,
                    descriptive title.
                  </p>
                </div>
              </div>

              <div className="edit-request-field-control">
                <input
                  type="text"
                  id="title"
                  name="title"
                  value={formData.title}
                  maxLength={120}
                  placeholder="e.g., Healing for my mom"
                  required
                  disabled={saving}
                  aria-invalid={Boolean(errors.title)}
                  aria-describedby={
                    errors.title
                      ? "edit-title-error"
                      : undefined
                  }
                  onChange={handleChange}
                />

                <div className="edit-request-field-footer">
                  <span>
                    {formData.title.length}/120
                  </span>
                </div>

                {errors.title && (
                  <p
                    id="edit-title-error"
                    className="edit-request-field-error"
                    role="alert"
                  >
                    {errors.title}
                  </p>
                )}
              </div>
            </div>

            {/* Category */}
            <div className="edit-request-form-row">
              <div className="edit-request-field-heading">
                <FieldIcon name="category" />

                <div>
                  <label htmlFor="category">
                    Category
                    <span className="edit-request-required">
                      *
                    </span>
                  </label>

                  <p>
                    Choose the category that best
                    fits your request.
                  </p>
                </div>
              </div>

              <div className="edit-request-field-control">
                <select
                  id="category"
                  name="category"
                  value={formData.category}
                  required
                  disabled={saving}
                  aria-invalid={Boolean(errors.category)}
                  aria-describedby={
                    errors.category
                      ? "edit-category-error"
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
                    id="edit-category-error"
                    className="edit-request-field-error"
                    role="alert"
                  >
                    {errors.category}
                  </p>
                )}
              </div>
            </div>

            {/* Prayer Details */}
            <div className="edit-request-form-row">
              <div className="edit-request-field-heading">
                <FieldIcon name="details" />

                <div>
                  <label htmlFor="details">
                    Prayer Details
                    <span className="edit-request-required">
                      *
                    </span>
                  </label>

                  <p>
                    Share more details so others
                    can pray with you.
                  </p>
                </div>
              </div>

              <div className="edit-request-field-control">
                <textarea
                  id="details"
                  name="details"
                  value={formData.details}
                  maxLength={5000}
                  placeholder="Write your prayer request in detail..."
                  rows={5}
                  required
                  disabled={saving}
                  aria-invalid={Boolean(errors.details)}
                  aria-describedby={
                    errors.details
                      ? "edit-details-error"
                      : undefined
                  }
                  onChange={handleChange}
                />

                <div className="edit-request-field-footer">
                  <span>
                    {formData.details.length}/5000
                  </span>
                </div>

                {errors.details && (
                  <p
                    id="edit-details-error"
                    className="edit-request-field-error"
                    role="alert"
                  >
                    {errors.details}
                  </p>
                )}
              </div>
            </div>

            {/* Visibility */}
            <div className="edit-request-form-row">
              <div className="edit-request-field-heading">
                <FieldIcon name="globe" />

                <div>
                  <p className="edit-request-field-label">
                    Visibility Settings
                    <span className="edit-request-required">
                      *
                    </span>
                  </p>

                  <p>
                    Choose who can see and
                    pray for your request.
                  </p>
                </div>
              </div>

              <div className="edit-request-field-control">
                <div
                  className="edit-request-visibility-options"
                  role="group"
                  aria-label="Prayer request visibility"
                >
                  <label
                    className={`edit-request-visibility-option${
                      formData.visibility === "public"
                        ? " is-selected"
                        : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="visibility"
                      value="public"
                      checked={
                        formData.visibility === "public"
                      }
                      disabled={saving}
                      onChange={handleChange}
                    />

                    <FormIcon name="globe" />

                    <span className="edit-request-visibility-copy">
                      <strong>Public</strong>
                      <small>Visible to everyone</small>
                    </span>

                    <span className="edit-request-radio-indicator" />
                  </label>

                  <label
                    className={`edit-request-visibility-option${
                      formData.visibility === "private"
                        ? " is-selected"
                        : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="visibility"
                      value="private"
                      checked={
                        formData.visibility === "private"
                      }
                      disabled={saving}
                      onChange={handleChange}
                    />

                    <FormIcon name="lock" />

                    <span className="edit-request-visibility-copy">
                      <strong>Private</strong>
                      <small>Only visible to you</small>
                    </span>

                    <span className="edit-request-radio-indicator" />
                  </label>
                </div>

                {errors.visibility && (
                  <p
                    className="edit-request-field-error"
                    role="alert"
                  >
                    {errors.visibility}
                  </p>
                )}
              </div>
            </div>

            {/* Optional Scripture */}
            <div className="edit-request-form-row">
              <div className="edit-request-field-heading">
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

              <div className="edit-request-field-control">
                <input
                  type="text"
                  id="scripture"
                  name="scripture"
                  value={formData.scripture}
                  maxLength={150}
                  placeholder="e.g., Philippians 4:6–7"
                  disabled={saving}
                  aria-invalid={Boolean(errors.scripture)}
                  aria-describedby={
                    errors.scripture
                      ? "edit-scripture-error"
                      : undefined
                  }
                  onChange={handleChange}
                />

                <p className="edit-request-field-hint">
                  Leave blank if you prefer.
                </p>

                {errors.scripture && (
                  <p
                    id="edit-scripture-error"
                    className="edit-request-field-error"
                    role="alert"
                  >
                    {errors.scripture}
                  </p>
                )}
              </div>
            </div>

            {/* Anonymous posting */}
            <div className="edit-request-form-row">
              <div className="edit-request-field-heading">
                <FieldIcon name="shield" />

                <div>
                  <p className="edit-request-field-label">
                    Privacy
                  </p>

                  <p>
                    Decide whether your name
                    appears with your request.
                  </p>
                </div>
              </div>

              <div className="edit-request-field-control">
                <label className="edit-request-anonymous-option">
                  <input
                    type="checkbox"
                    name="anonymous"
                    checked={formData.anonymous}
                    disabled={saving}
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

            {/* Edit confirmation */}
            <div className="edit-request-form-row">
              <div className="edit-request-field-heading">
                <FieldIcon name="check" />

                <div>
                  <p className="edit-request-field-label">
                    Save Confirmation
                  </p>

                  <p>
                    Your changes will be saved
                    to this existing request.
                  </p>
                </div>
              </div>

              <div className="edit-request-field-control">
                <div className="edit-request-confirmation">
                  <FormIcon name="shield" size={24} />

                  <p>
                    Your prayer history, existing comments,
                    request status and original archival
                    deadline will be preserved.
                  </p>
                </div>
              </div>
            </div>

            {/* Save error */}
            {submitError && (
              <p
                className="edit-request-error"
                role="alert"
              >
                {submitError}
              </p>
            )}

            {/* Save and Cancel */}
            <div className="edit-request-actions">
              <Link
                to={`/requests/${requestId}`}
                className="edit-request-cancel"
                aria-disabled={saving}
                onClick={(event) => {
                  if (saving) {
                    event.preventDefault();
                  }
                }}
              >
                Cancel
              </Link>

              <button
                type="submit"
                className="edit-request-submit-button"
                disabled={saving}
              >
                <span className="edit-request-submit-icon">
                  <FormIcon name="save" size={17} />
                </span>

                {saving
                  ? "Saving Changes..."
                  : "Save Changes"}
              </button>
            </div>

            <p className="edit-request-form-reminder">
              <FormIcon name="lock" size={13} />
              Share only information you're
              comfortable posting.
            </p>
          </form>
        </div>

        {/* Sidebar */}
        <aside className="edit-request-sidebar">
          {/* Live Preview */}
          <section className="edit-request-side-card">
            <h2>Live Preview</h2>

            <p className="edit-request-side-description">
              See how your updated request will appear
              when your changes are saved.
            </p>

            <div className="edit-request-preview">
              <div className="edit-request-preview-heading">
                <span className="edit-request-preview-icon">
                  <FormIcon name="heart" size={27} />
                </span>

                <span className="edit-request-preview-category">
                  {previewCategory}
                </span>
              </div>

              <h3>{previewTitle}</h3>

              <p className="edit-request-preview-details">
                {previewDetails}
              </p>

              <div className="edit-request-preview-meta">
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

                  <span>
                    {prayerCount} praying
                  </span>
                </div>

                {formData.anonymous && (
                  <div>
                    <FormIcon name="shield" size={16} />
                    <span>Anonymous</span>
                  </div>
                )}

                <div className="edit-request-preview-save">
                  <FormIcon name="bookmark" size={16} />
                  <span>Save</span>
                </div>
              </div>

              {previewScripture && (
                <div className="edit-request-preview-scripture">
                  <div>
                    <FormIcon name="leaf" size={17} />
                    <strong>Scripture</strong>
                  </div>

                  <p>{previewScripture}</p>
                </div>
              )}
            </div>

            {formData.visibility === "private" && (
              <p className="edit-request-preview-private-note">
                Private requests won't appear
                in the public community feed.
              </p>
            )}
          </section>

          {/* Tips */}
          <section className="edit-request-side-card edit-request-tips">
            <h2>
              <FormIcon name="leaf" size={20} />
              Tips for a Great Request
            </h2>

            <ul>
              <li>
                <FormIcon name="check" size={17} />
                <span>
                  Keep the request title clear and specific.
                </span>
              </li>

              <li>
                <FormIcon name="check" size={17} />
                <span>
                  Include updates that help others
                  know how to pray.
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
                  Add scripture if it brings
                  encouragement.
                </span>
              </li>

              <li>
                <FormIcon name="check" size={17} />
                <span>
                  Avoid sharing private information
                  about other people.
                </span>
              </li>
            </ul>
          </section>

          {/* Existing request information */}
          <section className="edit-request-side-card edit-request-existing">
            <h2>Existing Request</h2>

            <div className="edit-request-existing-row">
              <span>Status</span>

              <strong>
                {existingRequest?.status === "answered"
                  ? "Answered"
                  : "Active"}
              </strong>
            </div>

            <div className="edit-request-existing-row">
              <span>Created</span>

              <strong>
                {formatDate(existingRequest.created_at)}
              </strong>
            </div>

            <div className="edit-request-existing-row">
              <span>Prayers Received</span>

              <strong>{prayerCount}</strong>
            </div>

            <div className="edit-request-existing-row">
              <span>Archive Date</span>

              <strong>
                {formatDate(existingRequest.archive_at)}
              </strong>
            </div>

            <p className="edit-request-existing-note">
              Editing does not restart the request's
              14-day period.
            </p>
          </section>
        </aside>
      </div>
    </section>
  );
}

export default EditRequest;
