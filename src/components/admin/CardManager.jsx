
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import "./CardManager.css";

// Storage settings for card images
const BUCKET = "featured-media";
const MAX_FILE_BYTES = 5 * 1024 * 1024;

const IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

// The five card designs available to administrators
const CARD_TYPES = [
  { value: "message", label: "Message Only" },
  { value: "image_message", label: "Image + Message" },
  { value: "video_message", label: "YouTube Video + Message" },
  { value: "image_only", label: "Image Only" },
  { value: "video_only", label: "YouTube Video Only" },
];

// Positions available on the homepage
const PLACEMENTS = [
  { value: "above_impact", label: "Above Impact Summary" },
  { value: "below_activity", label: "Below Recent Activity" },
  { value: "above_featured", label: "Above Featured Encouragement" },
  { value: "below_featured", label: "Below Featured Encouragement" },
];

// Starting values for a new card
const EMPTY_CARD = {
  title: "",
  label: "",
  body: "",
  card_type: "message",
  image_path: null,
  video_url: null,
  button_text: null,
  button_path: null,
  placement: "below_featured",
  sort_order: 0,
  is_published: false,
};

// Checks whether a card needs an image
function usesImage(type) {
  return type === "image_message" || type === "image_only";
}

// Checks whether a card needs a video
function usesVideo(type) {
  return type === "video_message" || type === "video_only";
}

// Checks whether a card includes a message
function usesMessage(type) {
  return (
    type === "message" ||
    type === "image_message" ||
    type === "video_message"
  );
}

// Gets a video ID from a supported YouTube link
function getYouTubeId(value) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  try {
    const url = new URL(value.trim());

    if (url.protocol !== "https:") {
      return null;
    }

    const hostname = url.hostname.toLowerCase();
    let videoId = null;

    if (
      ["youtu.be", "www.youtu.be"].includes(hostname)
    ) {
      videoId = url.pathname.split("/").filter(Boolean)[0];
    } else if (
      [
        "youtube.com",
        "www.youtube.com",
        "m.youtube.com",
        "youtube-nocookie.com",
        "www.youtube-nocookie.com",
      ].includes(hostname)
    ) {
      const parts = url.pathname.split("/").filter(Boolean);

      if (parts[0] === "watch") {
        videoId = url.searchParams.get("v");
      } else if (
        ["embed", "shorts", "live"].includes(parts[0])
      ) {
        videoId = parts[1];
      }
    }

    return /^[A-Za-z0-9_-]{11}$/.test(videoId ?? "")
      ? videoId
      : null;
  } catch {
    return null;
  }
}

// Creates a safe YouTube player address
function videoPreviewUrl(value) {
  const id = getYouTubeId(value);

  return id
    ? `https://www.youtube-nocookie.com/embed/${id}`
    : "";
}

// Gets the public address of an uploaded image
function imageUrl(path) {
  if (!path) return "";

  const { data } = supabase.storage
    .from(BUCKET)
    .getPublicUrl(path);

  return data?.publicUrl || "";
}

// Checks image type and size
function validateImage(file) {
  if (!IMAGE_TYPES.includes(file.type)) {
    return "Choose a JPG, PNG, or WebP image.";
  }

  if (
    file.size < 1 ||
    file.size > MAX_FILE_BYTES
  ) {
    return "Image size must be between 1 byte and 5 MB.";
  }

  return "";
}

// Checks whether a card is ready to publish
function validatePublishedCard(card, file) {
  if (!card.title?.trim()) {
    return "Every card needs a heading.";
  }

  if (
    card.card_type === "message" &&
    !card.body?.trim()
  ) {
    return "Message Only cards need a message.";
  }

  if (
    usesImage(card.card_type) &&
    !file &&
    !card.image_path
  ) {
    return "Choose an image before publishing.";
  }

  if (
    usesVideo(card.card_type) &&
    !getYouTubeId(card.video_url || "")
  ) {
    return "Enter a valid HTTPS YouTube link.";
  }

  if (card.button_text?.trim()) {
    const path = (card.button_path || "").trim();

    if (
      !path.startsWith("/") ||
      path.startsWith("//") ||
      path.includes("\\")
    ) {
      return "Button destinations must be application paths like /requests.";
    }
  }

  return "";
}

// Sorts saved cards by their position and order
function compareCards(a, b) {
  return (
    a.placement.localeCompare(b.placement) ||
    a.sort_order - b.sort_order ||
    a.created_at.localeCompare(b.created_at)
  );
}

// Displays the administrator Card Manager
function CardManager() {
  // Stores saved cards and the current editor values
  const [cards, setCards] = useState([]);
  const [form, setForm] = useState({ ...EMPTY_CARD });
  const [editingId, setEditingId] = useState(null);

  // Stores the selected image and preview
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState("");

  // Tracks loading, saving, and messages
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Loads saved cards from Supabase
  async function loadCards() {
    const { data, error: loadError } = await supabase
      .from("content_cards")
      .select("*")
      .order("placement", { ascending: true })
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (loadError) {
      throw loadError;
    }

    const savedCards = (data ?? []).sort(compareCards);

    setCards(savedCards);

    return savedCards;
  }

  // Loads cards when Content Manager opens
  useEffect(() => {
    let active = true;

    // Gets all cards for the administrator
    async function start() {
      try {
        const { data, error: loadError } = await supabase
          .from("content_cards")
          .select("*")
          .order("placement", { ascending: true })
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true });

        if (!active) return;

        if (loadError) {
          throw loadError;
        }

        setCards((data ?? []).sort(compareCards));
      } catch (err) {
        if (active) {
          setError(
            `Unable to load cards: ${err.message}`
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    start();

    return () => {
      active = false;
    };
  }, []);

  // Creates a temporary preview for a selected image
  useEffect(() => {
    if (!selectedFile) {
      setPreview("");
      return;
    }

    const url = URL.createObjectURL(selectedFile);

    setPreview(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedFile]);

  // Updates a field in the card editor
  function updateField(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    setMessage("");
  }

  // Clears the form to create a new card
  function newCard() {
    setEditingId(null);
    setForm({ ...EMPTY_CARD });
    setSelectedFile(null);
    setMessage("");
    setError("");
  }

  // Opens an existing card for editing
  function editCard(card) {
    setEditingId(card.id);

    setForm({
      ...EMPTY_CARD,
      ...card,
    });

    setSelectedFile(null);
    setMessage("");
    setError("");
  }

  // Checks and remembers a selected image
  function chooseImage(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    const problem = validateImage(file);

    if (problem) {
      setMessage(problem);
      setSelectedFile(null);
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
    setMessage("");
  }

  // Saves a draft or publishes a card
  async function saveCard(event, publish) {
    event.preventDefault();

    if (busy) return;

    const problem = publish
      ? validatePublishedCard(form, selectedFile)
      : !form.title.trim()
        ? "Every card needs a heading, even as a draft."
        : "";

    if (problem) {
      setMessage(problem);
      return;
    }

    if (
      selectedFile &&
      usesImage(form.card_type)
    ) {
      const fileProblem = validateImage(selectedFile);

      if (fileProblem) {
        setMessage(fileProblem);
        return;
      }
    }

    setBusy(true);
    setMessage("");

    let uploadedPath = "";
    let saved = false;

    try {
      // Checks that I am signed in
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) {
        throw new Error("Please sign in again.");
      }

      // Finds the card if I am editing
      const existing = editingId
        ? cards.find((card) => card.id === editingId)
        : null;

      const positionChanged =
        existing &&
        existing.placement !== form.placement;

      // Finds the next order number for this position
      const nextOrder =
        cards
          .filter(
            (card) =>
              card.placement === form.placement &&
              card.id !== editingId
          )
          .reduce(
            (max, card) =>
              Math.max(max, card.sort_order),
            -1
          ) + 1;

      const payload = {
        title: form.title.trim(),
        label: form.label?.trim() || null,
        body: form.body?.trim() || null,
        card_type: form.card_type,
        image_path: form.image_path || null,
        video_url: form.video_url?.trim() || null,
        button_text: form.button_text?.trim() || null,
        button_path: form.button_path?.trim() || null,
        placement: form.placement,
        sort_order:
          !editingId || positionChanged
            ? nextOrder
            : form.sort_order,
        is_published: publish,
        updated_at: new Date().toISOString(),
      };

      // Uploads a new image when one is selected
      if (
        usesImage(form.card_type) &&
        selectedFile
      ) {
        const extension = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp",
        }[selectedFile.type];

        uploadedPath =
          `content-cards/${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } =
          await supabase.storage
            .from(BUCKET)
            .upload(uploadedPath, selectedFile, {
              contentType: selectedFile.type,
              cacheControl: "3600",
              upsert: false,
            });

        if (uploadError) {
          throw uploadError;
        }

        payload.image_path = uploadedPath;
      }

      // Saves YouTube links in a standard format
      if (
        usesVideo(form.card_type) &&
        getYouTubeId(payload.video_url || "")
      ) {
        const videoId = getYouTubeId(
          payload.video_url
        );

        payload.video_url =
          `https://www.youtube.com/watch?v=${videoId}`;
      }

      // Updates or creates the card in Supabase
      let result;

      if (editingId) {
        result = await supabase
          .from("content_cards")
          .update(payload)
          .eq("id", editingId)
          .select("id");
      } else {
        result = await supabase
          .from("content_cards")
          .insert({
            ...payload,
            created_by: userData.user.id,
          })
          .select("id");
      }

      if (result.error) {
        throw result.error;
      }

      if (result.data?.length !== 1) {
        throw new Error(
          "Card was not saved. Check administrator permissions."
        );
      }

      saved = true;

      await loadCards();

      setSelectedFile(null);
      setEditingId(result.data[0].id);

      setForm((current) => ({
        ...current,
        ...payload,
      }));

      setMessage(
        publish
          ? "Card published! Users can see it after reloading."
          : "Draft saved. Only administrators can see it here."
      );
    } catch (err) {
      console.error("Unable to save card:", err);

      // Removes an image if publishing failed
      if (uploadedPath && !saved) {
        const { error: cleanupError } =
          await supabase.storage
            .from(BUCKET)
            .remove([uploadedPath]);

        if (cleanupError) {
          console.error(
            "Unable to clean up image:",
            cleanupError
          );
        }
      }

      setMessage(
        `Unable to save card: ${err.message}`
      );
    } finally {
      setBusy(false);
    }
  }

  // Publishes or unpublishes an existing card
  async function togglePublished(card) {
    if (busy) return;

    const nextPublished = !card.is_published;

    if (nextPublished) {
      const problem = validatePublishedCard(card, null);

      if (problem) {
        editCard(card);
        setMessage(problem);
        return;
      }
    }

    setBusy(true);
    setMessage("");

    try {
      const { data, error: updateError } =
        await supabase
          .from("content_cards")
          .update({
            is_published: nextPublished,
            updated_at: new Date().toISOString(),
          })
          .eq("id", card.id)
          .select("id");

      if (updateError) {
        throw updateError;
      }

      if (data?.length !== 1) {
        throw new Error("Card was not updated.");
      }

      await loadCards();

      // Updates the editor if this card is open
      if (editingId === card.id) {
        setForm((current) => ({
          ...current,
          is_published: nextPublished,
        }));
      }

      setMessage(
        nextPublished
          ? "Card published."
          : "Card unpublished. It is hidden from users."
      );
    } catch (err) {
      setMessage(
        `Unable to change publication: ${err.message}`
      );
    } finally {
      setBusy(false);
    }
  }

  // Deletes a card after confirmation
  async function deleteCard(card) {
    if (busy) return;

    const confirmed = window.confirm(
      `Permanently delete "${card.title}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setBusy(true);
    setMessage("");

    try {
      const { data, error: deleteError } =
        await supabase
          .from("content_cards")
          .delete()
          .eq("id", card.id)
          .select("id");

      if (deleteError) {
        throw deleteError;
      }

      if (data?.length !== 1) {
        throw new Error("Card was not deleted.");
      }

      await loadCards();

      // Clears the editor if I deleted its card
      if (editingId === card.id) {
        setEditingId(null);
        setForm({ ...EMPTY_CARD });
        setSelectedFile(null);
      }

      setMessage(
        "Card permanently deleted. Stored images are retained for later cleanup."
      );
    } catch (err) {
      setMessage(
        `Unable to delete card: ${err.message}`
      );
    } finally {
      setBusy(false);
    }
  }

  // Moves a card up or down within its current section
  async function moveCard(card, direction) {
    if (busy) return;

    const group = cards
      .filter(
        (item) => item.placement === card.placement
      )
      .sort(
        (a, b) =>
          a.sort_order - b.sort_order ||
          a.created_at.localeCompare(b.created_at)
      );

    const index = group.findIndex(
      (item) => item.id === card.id
    );

    const other = group[index + direction];

    if (!other) return;

    setBusy(true);
    setMessage("");

    try {
      // Swaps the two cards in the selected section
      const next = [...group];

      [next[index], next[index + direction]] = [
        next[index + direction],
        next[index],
      ];

      // Assigns new order numbers to the group
      const changes = next.map((item, position) => ({
        id: item.id,
        sort_order: position,
      }));

      for (const change of changes) {
        const { data, error: updateError } =
          await supabase
            .from("content_cards")
            .update({
              sort_order: change.sort_order,
              updated_at: new Date().toISOString(),
            })
            .eq("id", change.id)
            .select("id");

        if (updateError) {
          throw updateError;
        }

        if (data?.length !== 1) {
          throw new Error("Unable to reorder cards.");
        }
      }

      const updatedCards = await loadCards();

      // Keeps the editor's order value up to date
      if (editingId) {
        const updated = updatedCards.find(
          (item) => item.id === editingId
        );

        if (updated) {
          setForm((current) => ({
            ...current,
            sort_order: updated.sort_order,
          }));
        }
      }

      setMessage("Card order updated.");
    } catch (err) {
      console.error("Unable to reorder cards:", err);

      setMessage(
        `Unable to reorder cards: ${err.message}`
      );

      try {
        await loadCards();
      } catch {
        // Keeps the current list if refreshing fails
      }
    } finally {
      setBusy(false);
    }
  }

  // Moves a saved card to another homepage section
  async function moveCardToPosition(card, newPlacement) {
    if (busy || card.placement === newPlacement) {
      return;
    }

    // Checks the selected section is allowed
    const validPlacement = PLACEMENTS.some(
      (position) => position.value === newPlacement
    );

    if (!validPlacement) {
      setMessage("Please choose a valid homepage position.");
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      // Finds the last card in the destination section
      const destinationCards = cards.filter(
        (item) =>
          item.placement === newPlacement &&
          item.id !== card.id
      );

      const nextOrder =
        destinationCards.reduce(
          (max, item) =>
            Math.max(max, item.sort_order),
          -1
        ) + 1;

      // Moves the card without changing its other content
      const { data, error: updateError } =
        await supabase
          .from("content_cards")
          .update({
            placement: newPlacement,
            sort_order: nextOrder,
            updated_at: new Date().toISOString(),
          })
          .eq("id", card.id)
          .select("id");

      if (updateError) {
        throw updateError;
      }

      if (data?.length !== 1) {
        throw new Error("The card could not be moved.");
      }

      // Reloads the updated card positions
      const updatedCards = await loadCards();

      // Updates the editor if I am editing this card
      if (editingId === card.id) {
        const updated = updatedCards.find(
          (item) => item.id === card.id
        );

        if (updated) {
          setForm((current) => ({
            ...current,
            placement: updated.placement,
            sort_order: updated.sort_order,
          }));
        }
      }

      const destinationName = PLACEMENTS.find(
        (position) => position.value === newPlacement
      )?.label;

      setMessage(
        `Card moved to ${destinationName}. Users will see its new position after reloading Home.`
      );
    } catch (err) {
      console.error("Unable to move card:", err);

      setMessage(
        `Unable to move card: ${err.message}`
      );

      // Refreshes the card list if something went wrong
      try {
        await loadCards();
      } catch {
        // Keeps the last displayed list if reload fails
      }
    } finally {
      setBusy(false);
    }
  }

  // Gets the current media previews
  const currentImage =
    preview || imageUrl(form.image_path);

  const currentVideo =
    videoPreviewUrl(form.video_url || "");

  // Groups cards by homepage position
  const cardGroups = PLACEMENTS.map((position) => ({
    ...position,
    cards: cards
      .filter(
        (card) => card.placement === position.value
      )
      .sort(
        (a, b) =>
          a.sort_order - b.sort_order ||
          a.created_at.localeCompare(b.created_at)
      ),
  }));

  if (loading) {
    return (
      <section className="card-manager" role="status">
        Loading custom cards...
      </section>
    );
  }

  if (error) {
    return (
      <section className="card-manager" role="alert">
        {error}
      </section>
    );
  }

  return (
    <section
      className="card-manager"
      aria-labelledby="card-manager-title"
    >
      {/* Card Manager heading */}
      <div className="card-manager-heading">
        <div>
          <h2 id="card-manager-title">
            Homepage Content Cards
          </h2>

          <p>
            Create messages, images, and videos that appear
            for everyone once published.
          </p>
        </div>

        <button
          type="button"
          className="card-manager-secondary"
          onClick={newCard}
          disabled={busy}
        >
          + New Card
        </button>
      </div>

      {/* Shows success and error messages */}
      {message && (
        <p className="card-manager-message" role="status">
          {message}
        </p>
      )}

      <div className="card-manager-layout">
        {/* Form for creating and editing cards */}
        <form
          className="card-manager-editor"
          onSubmit={(event) => saveCard(event, false)}
        >
          <h3>
            {editingId
              ? "Edit Content Card"
              : "Create Content Card"}
          </h3>

          {/* Card heading */}
          <label htmlFor="card-title">
            Card Heading *
          </label>

          <input
            id="card-title"
            required
            maxLength={150}
            value={form.title}
            onChange={(event) =>
              updateField("title", event.target.value)
            }
          />

          {/* Card template */}
          <label htmlFor="card-type">
            Content Type
          </label>

          <select
            id="card-type"
            value={form.card_type}
            onChange={(event) =>
              updateField("card_type", event.target.value)
            }
          >
            {CARD_TYPES.map((type) => (
              <option
                key={type.value}
                value={type.value}
              >
                {type.label}
              </option>
            ))}
          </select>

          {/* Message and label fields */}
          {usesMessage(form.card_type) && (
            <>
              <label htmlFor="card-label">
                Small Label (optional)
              </label>

              <input
                id="card-label"
                maxLength={50}
                value={form.label || ""}
                placeholder="e.g., WEEKLY MESSAGE"
                onChange={(event) =>
                  updateField(
                    "label",
                    event.target.value
                  )
                }
              />

              <label htmlFor="card-body">
                Message{" "}
                {form.card_type === "message"
                  ? "*"
                  : "(optional)"}
              </label>

              <textarea
                id="card-body"
                rows={4}
                maxLength={3000}
                value={form.body || ""}
                onChange={(event) =>
                  updateField(
                    "body",
                    event.target.value
                  )
                }
              />
            </>
          )}

          {/* Image upload controls */}
          {usesImage(form.card_type) && (
            <>
              <label htmlFor="card-image">
                Card Image
              </label>

              <input
                id="card-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={chooseImage}
                disabled={busy}
              />

              <small>
                JPG, PNG, or WebP, up to 5 MB.
                A 16:9 image works best.
              </small>

              {selectedFile && (
                <button
                  type="button"
                  className="card-manager-secondary"
                  disabled={busy}
                  onClick={() => setSelectedFile(null)}
                >
                  Cancel Selected Image
                </button>
              )}
            </>
          )}

          {/* YouTube video controls */}
          {usesVideo(form.card_type) && (
            <>
              <label htmlFor="card-video">
                YouTube URL
              </label>

              <input
                id="card-video"
                type="url"
                maxLength={500}
                value={form.video_url || ""}
                placeholder="https://www.youtube.com/watch?v=..."
                onChange={(event) =>
                  updateField(
                    "video_url",
                    event.target.value
                  )
                }
              />

              <small>
                Public or unlisted HTTPS YouTube
                videos are supported.
              </small>
            </>
          )}

          {/* Optional action button */}
          {usesMessage(form.card_type) && (
            <div className="card-manager-fields">
              <div>
                <label htmlFor="card-button-text">
                  Button Text (optional)
                </label>

                <input
                  id="card-button-text"
                  maxLength={80}
                  value={form.button_text || ""}
                  onChange={(event) =>
                    updateField(
                      "button_text",
                      event.target.value
                    )
                  }
                />
              </div>

              <div>
                <label htmlFor="card-button-path">
                  Button Destination
                </label>

                <input
                  id="card-button-path"
                  maxLength={200}
                  value={form.button_path || ""}
                  placeholder="/requests"
                  onChange={(event) =>
                    updateField(
                      "button_path",
                      event.target.value
                    )
                  }
                />
              </div>
            </div>
          )}

          {/* Selects the homepage section */}
          <label htmlFor="card-placement">
            Homepage Position
          </label>

          <select
            id="card-placement"
            value={form.placement}
            onChange={(event) =>
              updateField(
                "placement",
                event.target.value
              )
            }
          >
            {PLACEMENTS.map((placement) => (
              <option
                key={placement.value}
                value={placement.value}
              >
                {placement.label}
              </option>
            ))}
          </select>

          {/* Previews the selected card */}
          <div className="card-manager-preview">
            <span className="card-manager-eyebrow">
              PREVIEW ·{" "}
              {
                CARD_TYPES.find(
                  (type) =>
                    type.value === form.card_type
                )?.label
              }
            </span>

            <h4>
              {form.title || "Your Card Heading"}
            </h4>

            {usesImage(form.card_type) &&
              currentImage && (
                <img
                  src={currentImage}
                  alt="Card preview"
                />
              )}

            {usesVideo(form.card_type) &&
              currentVideo && (
                <iframe
                  title="Card video preview"
                  src={currentVideo}
                  loading="lazy"
                  allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              )}

            {usesMessage(form.card_type) && (
              <>
                {form.label?.trim() && (
                  <small>{form.label}</small>
                )}

                <p>
                  {form.body ||
                    "Your optional message will appear here."}
                </p>

                {form.button_text?.trim() && (
                  <span className="card-manager-preview-button">
                    {form.button_text} →
                  </span>
                )}
              </>
            )}
          </div>

          {/* Save and publish buttons */}
          <div className="card-manager-actions">
            <button
              type="submit"
              className="card-manager-secondary"
              disabled={busy}
            >
              {busy ? "Working..." : "Save as Draft"}
            </button>

            <button
              type="button"
              className="card-manager-primary"
              disabled={busy}
              onClick={(event) =>
                saveCard(event, true)
              }
            >
              {busy ? "Working..." : "Publish Card"}
            </button>
          </div>

          <small>
            New cards are drafts until published.
            Saving a published card as a draft
            will unpublish it.
          </small>
        </form>

        {/* List of saved homepage cards */}
        <div className="card-manager-list">
          <h3>
            Saved Cards ({cards.length})
          </h3>

          {cardGroups.map((group) => (
            <section
              key={group.value}
              className="card-manager-group"
            >
              <h4>
                {group.label}{" "}
                <span>({group.cards.length})</span>
              </h4>

              {group.cards.length === 0 && (
                <p className="card-manager-empty">
                  No cards here yet.
                </p>
              )}

              {group.cards.map((card, index) => (
                <article
                  key={card.id}
                  className="card-manager-item"
                >
                  {/* Card heading and publication status */}
                  <div className="card-manager-item-header">
                    <strong>
                      {card.title}
                    </strong>

                    <span
                      className={
                        card.is_published
                          ? "card-manager-status published"
                          : "card-manager-status"
                      }
                    >
                      {card.is_published
                        ? "Published"
                        : "Draft"}
                    </span>
                  </div>

                  <small>
                    {
                      CARD_TYPES.find(
                        (type) =>
                          type.value === card.card_type
                      )?.label
                    }
                  </small>

                  {/* Moves a card directly to another section */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "10px",
                      marginTop: "12px",
                    }}
                  >
                    <label
                      htmlFor={`move-card-${card.id}`}
                    >
                      Move To:
                    </label>

                    <select
                      id={`move-card-${card.id}`}
                      value={card.placement}
                      disabled={busy}
                      onChange={(event) =>
                        moveCardToPosition(
                          card,
                          event.target.value
                        )
                      }
                      aria-label={`Move ${card.title} to another section`}
                      style={{
                        width: "auto",
                        maxWidth: "100%",
                        flex: "1 1 200px",
                        fontSize: "12px",
                        padding: "8px 10px",
                      }}
                    >
                      {PLACEMENTS.map((placement) => (
                        <option
                          key={placement.value}
                          value={placement.value}
                        >
                          {placement.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Reorder, edit, publish, and delete */}
                  <div className="card-manager-item-actions">
                    <button
                      type="button"
                      disabled={
                        busy || index === 0
                      }
                      onClick={() =>
                        moveCard(card, -1)
                      }
                      aria-label={`Move ${card.title} up`}
                      title="Move up within this section"
                    >
                      ↑
                    </button>

                    <button
                      type="button"
                      disabled={
                        busy ||
                        index ===
                          group.cards.length - 1
                      }
                      onClick={() =>
                        moveCard(card, 1)
                      }
                      aria-label={`Move ${card.title} down`}
                      title="Move down within this section"
                    >
                      ↓
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        editCard(card)
                      }
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        togglePublished(card)
                      }
                    >
                      {card.is_published
                        ? "Unpublish"
                        : "Publish"}
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      className="card-manager-danger"
                      onClick={() =>
                        deleteCard(card)
                      }
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </section>
          ))}
        </div>
      </div>
    </section>
  );
}

export default CardManager;
