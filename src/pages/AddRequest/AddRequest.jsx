
import { useState } from "react";

// Form components
import Button from "../../components/ui/Button/Button";
import FormField from "../../components/ui/FormField/FormField";
import Input from "../../components/ui/Input/Input";
import Select from "../../components/ui/Select/Select";
import TextArea from "../../components/ui/TextArea/TextArea";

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

function AddRequest() {
  // Stores form values and messages
  const [formData, setFormData] = useState(initialFormData);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Updates the form when typing
  function handleChange(event) {
    const { name, value, type, checked } = event.target;

    setFormData((currentFormData) => ({
      ...currentFormData,
      [name]: type === "checkbox" ? checked : value,
    }));

    // Clears the field error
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
        setSubmitError("Please log in before submitting a request.");
        return;
      }

      // Finds the selected category
      const { data: category, error: categoryError } = await supabase
        .from("categories")
        .select("id")
        .eq("slug", formData.category)
        .eq("is_active", true)
        .single();

      if (categoryError || !category) {
        setSubmitError("Unable to find the selected category.");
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
        console.error("Request submission failed:", insertError);
        setSubmitError("Unable to save your request. Please try again.");
        return;
      }

      // Resets the form after saving
      setFormData({ ...initialFormData });
      setErrors({});
      setSuccessMessage("Your prayer request was submitted successfully.");
    } catch (error) {
      console.error("Unexpected submission error:", error);
      setSubmitError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="add-request-page">
      {/* Page heading */}
      <header className="add-request-header">
        <p className="add-request-eyebrow">
          Prayer Community
        </p>

        <h1>Add Prayer Request</h1>

        <p className="add-request-description">
          Share what is on your heart. You may post publicly or choose to
          remain anonymous.
        </p>
      </header>

      {/* Prayer request form */}
      <form
        className="add-request-form"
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
            disabled={loading}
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
            disabled={loading}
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
            disabled={loading}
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
            disabled={loading}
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
            disabled={loading}
            onChange={handleChange}
          />
        </FormField>

        {/* Anonymous posting option */}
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
              Your name will not appear with this request.
            </small>
          </span>
        </label>

        {/* Error and success messages */}
        {submitError && (
          <p role="alert" className="add-request-error">
            {submitError}
          </p>
        )}

        {successMessage && (
          <p role="status" className="add-request-success">
            {successMessage}
          </p>
        )}

        {/* Submit button */}
        <div className="add-request-actions">
          <Button type="submit" disabled={loading}>
            {loading ? "Submitting..." : "Submit Prayer Request"}
          </Button>
        </div>
      </form>
    </section>
  );
}

export default AddRequest;
