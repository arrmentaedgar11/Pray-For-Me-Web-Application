
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import "./BackgroundEditor.css";

// Stores the settings for the original background
const defaultBackground = {
  background_type: "original",
  image_path: "",
};

const BUCKET = "featured-media";
const CONTENT_KEY = "application_background";
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

// Gets the public URL for a saved background image
function getImageUrl(path) {
  if (!path) return "";

  const { data } = supabase.storage
    .from(BUCKET)
    .getPublicUrl(path);

  return data?.publicUrl || "";
}

// Checks that an image is supported and under 5 MB
function validateImage(file) {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return "Please choose a JPG, PNG, or WebP image.";
  }

  if (file.size === 0 || file.size > MAX_FILE_SIZE) {
    return "Please choose an image between 1 byte and 5 MB.";
  }

  return "";
}

// Displays the background settings in Content Manager
function BackgroundEditor() {
  // Stores saved settings and the current selection
  const [background, setBackground] = useState(defaultBackground);
  const [selectedType, setSelectedType] = useState("original");
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");

  // Tracks loading and publishing
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Loads the published background settings
  useEffect(() => {
    let active = true;

    async function loadBackground() {
      try {
        const { data, error: loadError } = await supabase
          .from("site_content")
          .select("content")
          .eq("content_key", CONTENT_KEY)
          .single();

        if (loadError) throw loadError;
        if (!active) return;

        const saved = {
          ...defaultBackground,
          ...data.content,
        };

        setBackground(saved);
        setSelectedType(saved.background_type);
      } catch (err) {
        console.error("Background loading error:", err);

        if (active) {
          setError("Unable to load background settings.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadBackground();

    return () => {
      active = false;
    };
  }, []);

  // Creates a temporary preview for a selected image
  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl("");
      return;
    }

    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  // Changes between the original and custom background
  function handleTypeChange(event) {
    setSelectedType(event.target.value);
    setMessage("");
  }

  // Checks and remembers an uploaded image
  function handleImageChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    const validationError = validateImage(file);

    if (validationError) {
      setSelectedFile(null);
      setMessage(validationError);
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
    setMessage("");
  }

  // Uploads and publishes the selected background
  async function handlePublish(event) {
    event.preventDefault();

    if (saving || loading || error) return;

    if (
      selectedType === "custom" &&
      !selectedFile &&
      !background.image_path
    ) {
      setMessage("Please select an image first.");
      return;
    }

    setSaving(true);
    setMessage("");

    let uploadedPath = "";
    let contentSaved = false;

    try {
      // Checks that I am signed in
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) {
        throw new Error("Please sign in again.");
      }

      const updatedBackground = {
        ...background,
        background_type: selectedType,
      };

      // Uploads a new image if I selected one
      if (selectedType === "custom" && selectedFile) {
        const extension = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp",
        }[selectedFile.type];

        uploadedPath =
          `backgrounds/${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from(BUCKET)
          .upload(uploadedPath, selectedFile, {
            contentType: selectedFile.type,
            cacheControl: "3600",
            upsert: false,
          });

        if (uploadError) throw uploadError;

        updatedBackground.image_path = uploadedPath;
      }

      // Saves the chosen background for every user
      const { data, error: saveError } = await supabase
        .from("site_content")
        .update({
          content: updatedBackground,
          updated_at: new Date().toISOString(),
          updated_by: userData.user.id,
        })
        .eq("content_key", CONTENT_KEY)
        .select("content_key");

      if (saveError) throw saveError;

      if (data?.length !== 1) {
        throw new Error("Background settings were not updated.");
      }

      contentSaved = true;

      setBackground(updatedBackground);
      setSelectedFile(null);

      setMessage(
        "Background published! Users will see it when they reload the application."
      );
    } catch (err) {
      console.error("Background publishing error:", err);

      // Removes an unpublished image if saving fails
      if (uploadedPath && !contentSaved) {
        const { error: cleanupError } =
          await supabase.storage
            .from(BUCKET)
            .remove([uploadedPath]);

        if (cleanupError) {
          console.error("Image cleanup failed:", cleanupError);
        }
      }

      setMessage("Unable to publish the background. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const savedImageUrl = getImageUrl(background.image_path);
  const activePreview = previewUrl || savedImageUrl;

  if (loading) {
    return <p role="status">Loading background settings...</p>;
  }

  if (error) {
    return <p role="alert">{error}</p>;
  }

  return (
    <form
      className="background-editor"
      onSubmit={handlePublish}
    >
      <div className="background-editor-heading">
        <h2>Application Background</h2>
        <p>
          Choose the background displayed across Pray 4 Me.
          The background stays in place while pages scroll.
        </p>
      </div>

      {/* Chooses the background appearance */}
      <label htmlFor="background-type">
        Background Appearance
      </label>

      <select
        id="background-type"
        value={selectedType}
        onChange={handleTypeChange}
        disabled={saving}
      >
        <option value="original">
          Original Cream Background
        </option>

        <option value="custom">
          Custom Uploaded Background
        </option>
      </select>

      {/* Shows the image uploader */}
      {selectedType === "custom" && (
        <div className="background-editor-upload">
          <label htmlFor="background-image">
            Background Image
          </label>

          <input
            id="background-image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleImageChange}
            disabled={saving}
          />

          <small>
            JPG, PNG, or WebP. Maximum size: 5 MB.
            Recommended: 1920 × 1080 pixels or larger.
          </small>

          {selectedFile && (
            <button
              type="button"
              className="background-editor-cancel"
              onClick={() => setSelectedFile(null)}
              disabled={saving}
            >
              Cancel New Image
            </button>
          )}
        </div>
      )}

      {/* Previews the selected background */}
      <div className="background-editor-preview">
        <span>Background Preview</span>

        <div
          className="background-editor-preview-image"
          style={{
            backgroundImage:
              selectedType === "custom" && activePreview
                ? `url("${activePreview}")`
                : "none",
          }}
        >
          <div className="background-editor-preview-card">
            <strong>Pray 4 Me</strong>
            <p>Faith · Hope · Community</p>
          </div>
        </div>
      </div>

      {/* Shows messages after publishing */}
      {message && (
        <p className="background-editor-message" role="status">
          {message}
        </p>
      )}

      <button
        type="submit"
        className="background-editor-publish"
        disabled={saving}
      >
        {saving
          ? "Publishing..."
          : selectedType === "original"
            ? "Restore Original Background"
            : "Publish Custom Background"}
      </button>
    </form>
  );
}

export default BackgroundEditor;
