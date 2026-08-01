// React state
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

function AddRequest() {
  // Stores the form values
  const [formData, setFormData] = useState({
    title: "",
    category: "",
    details: "",
    visibility: "public",
    scripture: "",
    anonymous: false,
  });

  // Stores validation errors
  const [errors, setErrors] = useState({});

  // Updates the form when the user types
  function handleChange(event) {
    const { name, value, type, checked } = event.target;

    setFormData((currentFormData) => ({
      ...currentFormData,
      [name]: type === "checkbox" ? checked : value,
    }));

    // Clears the error for the field being changed
    setErrors((currentErrors) => ({
      ...currentErrors,
      [name]: "",
    }));
  }

  // Checks the form before submission
  function validateForm() {
    const validationErrors = {};

    if (!formData.title.trim()) {
      validationErrors.title = "Please enter a request title.";
    } else if (formData.title.trim().length < 5) {
      validationErrors.title =
        "The request title must be at least 5 characters.";
    }

    if (!formData.category) {
      validationErrors.category = "Please select a category.";
    }

    if (!formData.details.trim()) {
      validationErrors.details =
        "Please enter the prayer request details.";
    } else if (formData.details.trim().length < 20) {
      validationErrors.details =
        "Prayer details must be at least 20 characters.";
    }

    if (!formData.visibility) {
      validationErrors.visibility =
        "Please select a visibility option.";
    }

    if (formData.scripture.trim().length > 150) {
      validationErrors.scripture =
        "The scripture reference must be 150 characters or fewer.";
    }

    return validationErrors;
  }

  // Tests the Supabase connection after validation
  async function handleSubmit(event) {
    event.preventDefault();

    const validationErrors = validateForm();

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    console.log("Connecting to Supabase...");

    const { data, error } = await supabase.auth.getSession();

    if (error) {
      console.error("Connection failed:");
      console.error(error);
      return;
    }

    console.log("Connected to Supabase!");
    console.log(data);

    console.log("Current form:");
    console.log(formData);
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
            onChange={handleChange}
          />
        </FormField>

        {/* Anonymous option */}
        <label className="anonymous-option">
          <input
            type="checkbox"
            name="anonymous"
            checked={formData.anonymous}
            onChange={handleChange}
          />

          <span>
            <strong>Post anonymously</strong>
            <small>
              Your name will not appear with this request.
            </small>
          </span>
        </label>

        {/* Submit button */}
        <div className="add-request-actions">
          <Button type="submit">
            Submit Prayer Request
          </Button>
        </div>
      </form>
    </section>
  );
}

export default AddRequest;