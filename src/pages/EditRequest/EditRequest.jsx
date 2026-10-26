
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

// Form components
import Button from "../../components/ui/Button/Button";
import FormField from "../../components/ui/FormField/FormField";
import Input from "../../components/ui/Input/Input";
import Select from "../../components/ui/Select/Select";
import TextArea from "../../components/ui/TextArea/TextArea";

// Supabase connection
import { supabase } from "../../lib/supabaseClient";

// Page styles
import "./EditRequest.css";

const initialFormData = {
  title: "",
  category: "",
  details: "",
  visibility: "public",
  scripture: "",
  anonymous: false,
};

function EditRequest() {
  const { requestId } = useParams();
  const navigate = useNavigate();

  // Stores request details and form values
  const [formData, setFormData] = useState(initialFormData);
  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [requestOwnerId, setRequestOwnerId] = useState(null);

  // Stores form validation and submission 
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    // Loads the owner's existing prayer request
    async function loadRequest() {
      setPageLoading(true);
      setPageError("");
      setRequestOwnerId(null);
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

        const { data, error: requestError } = await supabase
          .from("prayer_requests")
          .select(`
            id,
            user_id,
            title,
            details,
            visibility,
            scripture,
            is_anonymous,
            categories (
              slug
            )
          `)
          .eq("id", requestId)
          .eq("user_id", userData.user.id)
          .maybeSingle();

        if (!active) return;

        if (requestError) {
          console.error("Unable to load request:", requestError);
          setPageError("Unable to load this prayer request.");
          return;
        }

        if (!data) {
          setPageError(
            "This request was not found or does not belong to your account."
          );
          return;
        }

        if (!data.categories?.slug) {
          setPageError("Unable to load the request's category.");
          return;
        }

        setRequestOwnerId(data.user_id);

        // Pre-fills the form with the existing request data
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

        console.error("Edit request loading error:", err);
        setPageError("Something went wrong while loading the request.");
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

  // Updates form values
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

  // Validates the form before submission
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

  // Updates the existing prayer request
  async function handleSubmit(event) {
    event.preventDefault();

    if (saving || pageLoading || !requestOwnerId) return;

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
        userData.user.id !== requestOwnerId
      ) {
        setSubmitError("You are not authorized to edit this request.");
        return;
      }

      // Finds the category ID based
      const { data: category, error: categoryError } = await supabase
        .from("categories")
        .select("id")
        .eq("slug", formData.category)
        .eq("is_active", true)
        .maybeSingle();

      if (categoryError || !category) {
        setSubmitError("Unable to find the selected category.");
        return;
      }

      // Updates only the allowed fields of the existing request
      const { data, error: updateError } = await supabase
        .from("prayer_requests")
        .update({
          category_id: category.id,
          title: formData.title.trim(),
          details: formData.details.trim(),
          visibility: formData.visibility,
          scripture: formData.scripture.trim() || null,
          is_anonymous: formData.anonymous,
        })
        .eq("id", requestId)
        .eq("user_id", userData.user.id)
        .select("id")
        .maybeSingle();

      if (updateError) {
        console.error("Unable to update request:", updateError);
        setSubmitError(
          "Unable to update your prayer request. Please try again."
        );
        return;
      }

      if (!data) {
        setSubmitError(
          "This request could not be updated. Please reload and try again."
        );
        return;
      }

      // Returns to the updated request
      navigate(`/requests/${data.id}`, { replace: true });
    } catch (err) {
      console.error("Unexpected request update error:", err);
      setSubmitError("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (pageLoading) {
    return (
      <section className="edit-request-page">
        <p className="edit-request-loading" role="status">
          Loading prayer request...
        </p>
      </section>
    );
  }

  if (pageError) {
    return (
      <section className="edit-request-page">
        <div className="edit-request-page-error" role="alert">
          <h1>Unable to Edit Request</h1>
          <p>{pageError}</p>
          <Link to="/profile">Return to Profile</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="edit-request-page">
      <header className="edit-request-header">
        <Link to="/profile" className="edit-request-back">
          ← Back to Profile
        </Link>

        <p className="edit-request-eyebrow">
          Prayer Community
        </p>

        <h1>Edit Prayer Request</h1>

        <p className="edit-request-description">
          Update your prayer request while keeping its existing
          prayer history and status.
        </p>
      </header>

      <form
        className="edit-request-form"
        onSubmit={handleSubmit}
        noValidate
      >
        <FormField
          label="Request Title"
          htmlFor="title"
          helperText="Please summarize your request in a few words."
          error={errors.title}
          required
        >
          <Input
            type="text"
            id="title"
            name="title"
            value={formData.title}
            placeholder="Example: Prayer for my family"
            required
            disabled={saving}
            onChange={handleChange}
          />
        </FormField>

        <FormField
          label="Category"
          htmlFor="category"
          helperText="Choose the category that best fits your request."
          error={errors.category}
          required
        >
          <Select
            id="category"
            name="category"
            value={formData.category}
            required
            disabled={saving}
            onChange={handleChange}
          >
            <option value="">Select a category</option>
            <option value="health">Health</option>
            <option value="family">Family</option>
            <option value="relationships">Relationships</option>
            <option value="work">Work and Career</option>
            <option value="finances">Finances</option>
            <option value="faith">Faith and Spiritual Growth</option>
            <option value="grief">Grief and Loss</option>
            <option value="other">Other</option>
          </Select>
        </FormField>

        <FormField
          label="Prayer Details"
          htmlFor="details"
          helperText="Share only the information you feel comfortable providing."
          error={errors.details}
          required
        >
          <TextArea
            id="details"
            name="details"
            value={formData.details}
            placeholder="Describe your prayer request..."
            rows={7}
            required
            disabled={saving}
            onChange={handleChange}
          />
        </FormField>

        <FormField
          label="Visibility"
          htmlFor="visibility"
          helperText="Public requests can be viewed by the prayer community."
          error={errors.visibility}
          required
        >
          <Select
            id="visibility"
            name="visibility"
            value={formData.visibility}
            required
            disabled={saving}
            onChange={handleChange}
          >
            <option value="public">Public</option>
            <option value="private">Private</option>
          </Select>
        </FormField>

        <FormField
          label="Optional Scripture"
          htmlFor="scripture"
          helperText="You may include a Bible verse that is meaningful to you."
          error={errors.scripture}
        >
          <Input
            type="text"
            id="scripture"
            name="scripture"
            value={formData.scripture}
            placeholder="Example: Philippians 4:6–7"
            disabled={saving}
            onChange={handleChange}
          />
        </FormField>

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
              Your name will not appear with this request.
            </small>
          </span>
        </label>

        {submitError && (
          <p className="edit-request-error" role="alert">
            {submitError}
          </p>
        )}

        <div className="edit-request-actions">
          <Link
            to={`/requests/${requestId}`}
            className="edit-request-cancel"
            aria-disabled={saving}
            onClick={(event) => {
              if (saving) event.preventDefault();
            }}
          >
            Cancel
          </Link>

          <Button type="submit" disabled={saving}>
            {saving ? "Saving Changes..." : "Save Changes"}
          </Button>
        </div>
      </form>
    </section>
  );
}

export default EditRequest;
