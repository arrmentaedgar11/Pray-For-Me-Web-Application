
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";

import BackgroundEditor from "./BackgroundEditor.jsx";
import CardManager from "./CardManager.jsx";

import "./ContentEditor.css";

// Storage settings for featured images
const BUCKET = "featured-media";
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

// Original content if Supabase has no saved values
const defaults = {
  sidebar_scripture: {
    text: "Do not be anxious about anything, but in everything, by prayer...",
    reference: "Philippians 4:6",
  },

  dashboard_scripture: {
    text: "The prayer of a righteous person is powerful and effective.",
    reference: "James 5:16",
  },

  featured_encouragement: {
    section_heading: "Featured Encouragement",
    label: "WELCOME",
    title: "A Special Welcome to Our Pray 4 Me Community",
    description:
      "We're glad you're here. Whether you're seeking prayer or offering encouragement, this is a place to find hope, share life's moments, and walk together in faith.",
    button_text: "Explore Prayer Requests",
    button_path: "/requests",
    media_type: "illustration",
    video_url: "",
    image_path: "",
  },
};

// Gets the video ID from a YouTube link
function getYouTubeId(value) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  try {
    const url = new URL(value.trim());

    if (url.protocol !== "https:") {
      return null;
    }

    const host = url.hostname.toLowerCase();
    let id = null;

    if (["youtu.be", "www.youtu.be"].includes(host)) {
      id = url.pathname.split("/").filter(Boolean)[0];
    } else if (
      [
        "youtube.com",
        "www.youtube.com",
        "m.youtube.com",
        "youtube-nocookie.com",
        "www.youtube-nocookie.com",
      ].includes(host)
    ) {
      const parts = url.pathname.split("/").filter(Boolean);

      if (parts[0] === "watch") {
        id = url.searchParams.get("v");
      } else if (
        ["embed", "shorts", "live"].includes(parts[0])
      ) {
        id = parts[1];
      }
    }

    return /^[A-Za-z0-9_-]{11}$/.test(id || "")
      ? id
      : null;
  } catch {
    return null;
  }
}

// Creates a safe YouTube player address
function getYouTubeEmbedUrl(value) {
  const id = getYouTubeId(value);

  return id
    ? `https://www.youtube-nocookie.com/embed/${id}`
    : "";
}

// Gets the public address of an uploaded image
function getFeaturedImageUrl(path) {
  if (!path) return "";

  const { data } = supabase.storage
    .from(BUCKET)
    .getPublicUrl(path);

  return data?.publicUrl || "";
}

// Checks the selected image before uploading
function validateImage(file) {
  if (!IMAGE_TYPES.includes(file.type)) {
    return "Please select a JPG, PNG, or WebP image.";
  }

  if (
    file.size === 0 ||
    file.size > MAX_IMAGE_SIZE
  ) {
    return "The image must be between 1 byte and 5 MB.";
  }

  return "";
}

// Displays the editor for a scripture section
function ScriptureSection({
  contentKey,
  title,
  description,
  values,
  message,
  savingKey,
  onChange,
  onPublish,
}) {
  const id = contentKey.replaceAll("_", "-");

  return (
    <form
      className="content-editor-card"
      onSubmit={(event) =>
        onPublish(event, contentKey)
      }
    >
      <div className="content-editor-card-heading">
        <h2>{title}</h2>
        <p>{description}</p>
      </div>

      <label htmlFor={`${id}-text`}>
        Scripture Text
      </label>

      <textarea
        id={`${id}-text`}
        rows={3}
        maxLength={500}
        required
        value={values.text}
        onChange={(event) =>
          onChange(
            contentKey,
            "text",
            event.target.value
          )
        }
      />

      <label htmlFor={`${id}-reference`}>
        Scripture Reference
      </label>

      <input
        id={`${id}-reference`}
        type="text"
        maxLength={100}
        required
        value={values.reference}
        onChange={(event) =>
          onChange(
            contentKey,
            "reference",
            event.target.value
          )
        }
      />

      {/* Scripture preview */}
      <div className="content-editor-preview">
        <span>Preview</span>

        <blockquote>
          “{values.text}”
        </blockquote>

        <small>{values.reference}</small>
      </div>

      {message && (
        <p
          className="content-editor-message"
          role="status"
        >
          {message}
        </p>
      )}

      <button
        type="submit"
        className="content-editor-publish"
        disabled={savingKey !== null}
      >
        {savingKey === contentKey
          ? "Publishing..."
          : `Publish ${title}`}
      </button>
    </form>
  );
}

// Displays and manages the administrator site content
function ContentEditor() {
  // Stores the content I am editing
  const [content, setContent] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingKey, setSavingKey] = useState(null);
  const [messages, setMessages] = useState({});

  // Stores the featured image before publishing
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState("");

  // Loads existing content from Supabase
  useEffect(() => {
    let active = true;

    async function loadContent() {
      try {
        const { data, error: loadError } =
          await supabase
            .from("site_content")
            .select("content_key, content")
            .in(
              "content_key",
              Object.keys(defaults)
            );

        if (!active) return;

        if (loadError) {
          throw loadError;
        }

        const saved = { ...defaults };

        for (const row of data ?? []) {
          if (defaults[row.content_key]) {
            saved[row.content_key] = {
              ...defaults[row.content_key],
              ...row.content,
            };
          }
        }

        setContent(saved);
      } catch (err) {
        if (active) {
          console.error(
            "Unable to load site content:",
            err
          );

          setError(
            "Unable to load site content. Please refresh."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadContent();

    return () => {
      active = false;
    };
  }, []);

  // Creates a preview of the selected image
  useEffect(() => {
    if (!selectedImage) {
      setImagePreview("");
      return;
    }

    const url = URL.createObjectURL(selectedImage);

    setImagePreview(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedImage]);

  // Updates a field before it is published
  function changeField(key, field, value) {
    setContent((current) => ({
      ...current,
      [key]: {
        ...current[key],
        [field]: value,
      },
    }));

    setMessages((current) => ({
      ...current,
      [key]: "",
    }));
  }

  // Checks and selects a featured image
  function chooseImage(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    const problem = validateImage(file);

    if (problem) {
      setSelectedImage(null);

      setMessages((current) => ({
        ...current,
        featured_encouragement: problem,
      }));

      event.target.value = "";
      return;
    }

    setSelectedImage(file);

    setMessages((current) => ({
      ...current,
      featured_encouragement: "",
    }));
  }

  // Cancels an image that is not published
  function cancelImage() {
    setSelectedImage(null);

    setMessages((current) => ({
      ...current,
      featured_encouragement: "",
    }));
  }

  // Publishes one content section to Supabase
  async function publish(event, key) {
    event.preventDefault();

    if (
      savingKey !== null ||
      loading ||
      error
    ) {
      return;
    }

    const values = content[key];

    // Finds the required fields
    const fields =
      key === "featured_encouragement"
        ? [
            "section_heading",
            "label",
            "title",
            "description",
            "button_text",
            "button_path",
            "media_type",
          ]
        : ["text", "reference"];

    // Checks for missing information
    const missingField = fields.some(
      (field) =>
        typeof values[field] !== "string" ||
        !values[field].trim()
    );

    if (missingField) {
      setMessages((current) => ({
        ...current,
        [key]: "Please complete all required fields.",
      }));

      return;
    }

    if (key === "featured_encouragement") {
      const path = values.button_path.trim();

      // Checks the button destination
      if (
        !path.startsWith("/") ||
        path.startsWith("//") ||
        path.includes("\\")
      ) {
        setMessages((current) => ({
          ...current,
          [key]:
            "Use an application path such as /requests.",
        }));

        return;
      }

      // Checks the media type
      if (
        !["illustration", "youtube", "image"].includes(
          values.media_type
        )
      ) {
        setMessages((current) => ({
          ...current,
          [key]: "Choose a supported media type.",
        }));

        return;
      }

      // Checks the YouTube link
      if (
        values.media_type === "youtube" &&
        !getYouTubeId(values.video_url)
      ) {
        setMessages((current) => ({
          ...current,
          [key]:
            "Enter a valid HTTPS YouTube link.",
        }));

        return;
      }

      // Makes sure an image is available
      if (
        values.media_type === "image" &&
        !selectedImage &&
        !values.image_path
      ) {
        setMessages((current) => ({
          ...current,
          [key]:
            "Choose an image before publishing.",
        }));

        return;
      }

      // Checks the image before uploading
      if (
        values.media_type === "image" &&
        selectedImage
      ) {
        const problem =
          validateImage(selectedImage);

        if (problem) {
          setMessages((current) => ({
            ...current,
            [key]: problem,
          }));

          return;
        }
      }
    }

    setSavingKey(key);

    setMessages((current) => ({
      ...current,
      [key]: "",
    }));

    let uploadedPath = "";
    let saved = false;

    try {
      // Checks the signed-in user
      const {
        data: userData,
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !userData.user) {
        throw new Error("Please sign in again.");
      }

      // Removes extra spaces before saving
      const updated = Object.fromEntries(
        Object.entries(values).map(
          ([field, value]) => [
            field,
            typeof value === "string"
              ? value.trim()
              : value,
          ]
        )
      );

      // Stores a standard YouTube link
      if (
        key === "featured_encouragement" &&
        updated.media_type === "youtube"
      ) {
        const videoId =
          getYouTubeId(updated.video_url);

        updated.video_url =
          `https://www.youtube.com/watch?v=${videoId}`;
      }

      // Uploads a new featured image
      if (
        key === "featured_encouragement" &&
        updated.media_type === "image" &&
        selectedImage
      ) {
        const extension = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp",
        }[selectedImage.type];

        uploadedPath =
          `featured/${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } =
          await supabase.storage
            .from(BUCKET)
            .upload(
              uploadedPath,
              selectedImage,
              {
                contentType: selectedImage.type,
                upsert: false,
                cacheControl: "3600",
              }
            );

        if (uploadError) {
          throw uploadError;
        }

        updated.image_path = uploadedPath;
      }

      // Saves the published content
      const { data, error: saveError } =
        await supabase
          .from("site_content")
          .update({
            content: updated,
            updated_at: new Date().toISOString(),
            updated_by: userData.user.id,
          })
          .eq("content_key", key)
          .select("content_key");

      if (saveError) {
        throw saveError;
      }

      if (data?.length !== 1) {
        throw new Error(
          "The content was not saved. Check administrator access."
        );
      }

      saved = true;

      // Updates the displayed content
      setContent((current) => ({
        ...current,
        [key]: updated,
      }));

      if (uploadedPath) {
        setSelectedImage(null);
      }

      setMessages((current) => ({
        ...current,
        [key]:
          "Published successfully. Users will see changes when they reload.",
      }));
    } catch (err) {
      console.error(
        "Unable to publish site content:",
        err
      );

      // Removes an unused upload if saving failed
      if (uploadedPath && !saved) {
        const { error: cleanupError } =
          await supabase.storage
            .from(BUCKET)
            .remove([uploadedPath]);

        if (cleanupError) {
          console.error(
            "Image cleanup failed:",
            cleanupError
          );
        }
      }

      setMessages((current) => ({
        ...current,
        [key]: `Unable to publish: ${err.message}`,
      }));
    } finally {
      setSavingKey(null);
    }
  }

  if (loading) {
    return (
      <section
        className="content-editor-page"
        role="status"
      >
        Loading content manager...
      </section>
    );
  }

  if (error) {
    return (
      <section
        className="content-editor-page"
        role="alert"
      >
        {error}
      </section>
    );
  }

  const featured =
    content.featured_encouragement;

  const videoPreview =
    getYouTubeEmbedUrl(featured.video_url);

  const displayedImage =
    imagePreview ||
    getFeaturedImageUrl(featured.image_path);

  return (
    <section className="content-editor-page">
      {/* Content Manager heading */}
      <header className="content-editor-header">
        <span className="content-editor-label">
          Administration
        </span>

        <h1>Content Manager</h1>

        <p>
          Update the content displayed throughout
          Pray 4 Me. Each section is published separately.
        </p>
      </header>

      {/* Independent Flexbox columns prevent the tall featured editor
          from creating empty grid rows beneath shorter cards. */}
      <div className="content-editor-layout">
        <div className="content-editor-column">
        {/* Sidebar scripture editor */}
        <ScriptureSection
          contentKey="sidebar_scripture"
          title="Sidebar Scripture"
          description="This verse appears in the application's navigation sidebar."
          values={content.sidebar_scripture}
          message={messages.sidebar_scripture}
          savingKey={savingKey}
          onChange={changeField}
          onPublish={publish}
        />

        {/* Homepage scripture editor */}
        <ScriptureSection
          contentKey="dashboard_scripture"
          title="Homepage Scripture"
          description="This verse appears in the scripture banner at the bottom of the homepage."
          values={content.dashboard_scripture}
          message={messages.dashboard_scripture}
          savingKey={savingKey}
          onChange={changeField}
          onPublish={publish}
        />

        {/* Background controls follow the scripture editors. */}
        <div className="content-editor-layout-item">
          <BackgroundEditor />
        </div>
        </div>

        <div className="content-editor-column">
        {/* Existing Featured Encouragement editor */}
        <form
          className="content-editor-card"
          onSubmit={(event) =>
            publish(event, "featured_encouragement")
          }
        >
          <div className="content-editor-card-heading">
            <h2>Featured Encouragement</h2>

            <p>
              Edit the current welcome card,
              including its section heading,
              image, or video.
            </p>
          </div>

          {/* Customizable section heading */}
          <label htmlFor="featured-section-heading">
            Section Heading
          </label>

          <input
            id="featured-section-heading"
            type="text"
            maxLength={150}
            required
            value={
              featured.section_heading ||
              "Featured Encouragement"
            }
            onChange={(event) =>
              changeField(
                "featured_encouragement",
                "section_heading",
                event.target.value
              )
            }
          />

          {/* Welcome label */}
          <label htmlFor="featured-label">
            Label
          </label>

          <input
            id="featured-label"
            type="text"
            maxLength={50}
            required
            value={featured.label}
            onChange={(event) =>
              changeField(
                "featured_encouragement",
                "label",
                event.target.value
              )
            }
          />

          {/* Welcome card heading */}
          <label htmlFor="featured-title">
            Heading
          </label>

          <input
            id="featured-title"
            type="text"
            maxLength={150}
            required
            value={featured.title}
            onChange={(event) =>
              changeField(
                "featured_encouragement",
                "title",
                event.target.value
              )
            }
          />

          {/* Welcome card description */}
          <label htmlFor="featured-description">
            Description
          </label>

          <textarea
            id="featured-description"
            rows={4}
            maxLength={1000}
            required
            value={featured.description}
            onChange={(event) =>
              changeField(
                "featured_encouragement",
                "description",
                event.target.value
              )
            }
          />

          {/* Welcome card button settings */}
          <div className="content-editor-fields">
            <div>
              <label htmlFor="featured-button-text">
                Button Text
              </label>

              <input
                id="featured-button-text"
                type="text"
                maxLength={80}
                required
                value={featured.button_text}
                onChange={(event) =>
                  changeField(
                    "featured_encouragement",
                    "button_text",
                    event.target.value
                  )
                }
              />
            </div>

            <div>
              <label htmlFor="featured-button-path">
                Button Destination
              </label>

              <input
                id="featured-button-path"
                type="text"
                maxLength={200}
                required
                placeholder="/requests"
                value={featured.button_path}
                onChange={(event) =>
                  changeField(
                    "featured_encouragement",
                    "button_path",
                    event.target.value
                  )
                }
              />

              <small>
                Use an application path such as /requests.
              </small>
            </div>
          </div>

          {/* Selects the featured media type */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 10,
              marginTop: 16,
            }}
          >
            <label htmlFor="featured-media-type">
              Featured Media
            </label>

            <select
              id="featured-media-type"
              value={
                featured.media_type || "illustration"
              }
              onChange={(event) =>
                changeField(
                  "featured_encouragement",
                  "media_type",
                  event.target.value
                )
              }
              style={{
                width: "100%",
                padding: "12px 14px",
                border: "1px solid #dcd7cb",
                borderRadius: 9,
                background: "#fff",
                color: "#263d30",
                font: "inherit",
                fontSize: 14,
              }}
            >
              <option value="illustration">
                Default Sunrise Illustration
              </option>

              <option value="youtube">
                YouTube Video
              </option>

              <option value="image">
                Uploaded Image
              </option>
            </select>
          </div>

          {/* YouTube video controls */}
          {featured.media_type === "youtube" && (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                marginTop: 10,
              }}
            >
              <label htmlFor="featured-video-url">
                YouTube Video Link
              </label>

              <input
                id="featured-video-url"
                type="url"
                maxLength={500}
                required
                placeholder="https://www.youtube.com/watch?v=..."
                value={featured.video_url || ""}
                onChange={(event) =>
                  changeField(
                    "featured_encouragement",
                    "video_url",
                    event.target.value
                  )
                }
              />

              <small>
                Public and unlisted YouTube videos
                are supported.
              </small>

              {videoPreview ? (
                <iframe
                  title="Introduction video preview"
                  src={videoPreview}
                  loading="lazy"
                  allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  style={{
                    display: "block",
                    width: "100%",
                    maxWidth: 640,
                    aspectRatio: "16 / 9",
                    border: 0,
                    borderRadius: 12,
                  }}
                />
              ) : (
                <p>
                  Enter a valid YouTube link
                  to preview your video.
                </p>
              )}
            </div>
          )}

          {/* Featured image upload controls */}
          {featured.media_type === "image" && (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 12,
                marginTop: 10,
              }}
            >
              <label htmlFor="featured-image-upload">
                Featured Image
              </label>

              <input
                id="featured-image-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={chooseImage}
                disabled={savingKey !== null}
              />

              <small>
                JPG, PNG, or WebP.
                Maximum file size: 5 MB.
              </small>

              {selectedImage && (
                <div>
                  <p>
                    Selected: {selectedImage.name}
                  </p>

                  <button
                    type="button"
                    onClick={cancelImage}
                    disabled={savingKey !== null}
                  >
                    Cancel Image Selection
                  </button>
                </div>
              )}

              {displayedImage ? (
                <div>
                  <small>
                    {selectedImage
                      ? "New image — not published yet"
                      : "Previously uploaded image"}
                  </small>

                  <img
                    src={displayedImage}
                    alt="Featured image preview"
                    style={{
                      display: "block",
                      width: "100%",
                      maxWidth: 640,
                      aspectRatio: "16 / 9",
                      objectFit: "cover",
                      borderRadius: 12,
                      border: "1px solid #e6dfd2",
                    }}
                  />
                </div>
              ) : (
                <p>
                  No image selected.
                  Choose an image to preview it.
                </p>
              )}
            </div>
          )}

          {/* Previews the current welcome card */}
          <div className="content-editor-preview">
            <span>Preview</span>

            <small>
              Section:{" "}
              {featured.section_heading ||
                "Featured Encouragement"}
            </small>

            <small className="content-editor-preview-label">
              {featured.label}
            </small>

            <h3>{featured.title}</h3>

            <p>{featured.description}</p>

            <span className="content-editor-preview-button">
              {featured.button_text} →
            </span>
          </div>

          {/* Publishing message */}
          {messages.featured_encouragement && (
            <p
              className="content-editor-message"
              role="status"
            >
              {messages.featured_encouragement}
            </p>
          )}

          <button
            type="submit"
            className="content-editor-publish"
            disabled={savingKey !== null}
          >
            {savingKey === "featured_encouragement"
              ? "Publishing..."
              : "Publish Featured Encouragement"}
          </button>
        </form>

        </div>
      </div>

      {/* Card Manager needs the full available width for its controls. */}
      <div className="content-editor-full-width">
        <CardManager />
      </div>
    </section>
  );
}

export default ContentEditor;
