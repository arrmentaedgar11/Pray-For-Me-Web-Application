
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { supabase } from "../../lib/supabaseClient";
import "./HomepageCards.css";

const BUCKET = "featured-media";

// Finds the YouTube ID in links we support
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
    const segments = url.pathname.split("/").filter(Boolean);

    let id = null;

    if (["youtu.be", "www.youtu.be"].includes(host)) {
      id = segments[0];
    } else if (
      [
        "youtube.com",
        "www.youtube.com",
        "m.youtube.com",
        "youtube-nocookie.com",
        "www.youtube-nocookie.com",
      ].includes(host)
    ) {
      id =
        segments[0] === "watch"
          ? url.searchParams.get("v")
          : ["embed", "shorts", "live"].includes(segments[0])
            ? segments[1]
            : null;
    }

    return /^[a-zA-Z0-9_-]{11}$/.test(id || "")
      ? id
      : null;
  } catch {
    return null;
  }
}

// Gets the image address from Supabase Storage
function getCardImageUrl(path) {
  if (
    typeof path !== "string" ||
    !path.startsWith("content-cards/")
  ) {
    return "";
  }

  return (
    supabase.storage
      .from(BUCKET)
      .getPublicUrl(path).data?.publicUrl || ""
  );
}

// Gets a safe YouTube player address
function getCardVideoUrl(value) {
  const id = getYouTubeId(value);

  return id
    ? `https://www.youtube-nocookie.com/embed/${id}`
    : "";
}

// Checks an optional button points inside the application
function isValidInternalPath(path) {
  return (
    typeof path === "string" &&
    path.startsWith("/") &&
    !path.startsWith("//") &&
    !path.includes("\\")
  );
}

// Displays an image or video inside a card
function CardMedia({ card }) {
  const isImage = card.card_type.startsWith("image_");

  const image = isImage
    ? getCardImageUrl(card.image_path)
    : "";

  const video = isImage
    ? ""
    : getCardVideoUrl(card.video_url);

  if (image) {
    return (
      <img
        className="homepage-card-media"
        src={image}
        alt={card.title}
        loading="lazy"
      />
    );
  }

  if (video) {
    return (
      <iframe
        className="homepage-card-media"
        title={`${card.title} video`}
        src={video}
        loading="lazy"
        allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    );
  }

  return null;
}

// Displays one published card using its selected template
function ContentCard({ card }) {
  const messageOnly = card.card_type === "message";

  const mediaOnly = [
    "image_only",
    "video_only",
  ].includes(card.card_type);

  const mediaMessage = [
    "image_message",
    "video_message",
  ].includes(card.card_type);

  const showButton = Boolean(
    card.button_text?.trim() &&
    isValidInternalPath(card.button_path)
  );

  // Shows the compact message-only template
  if (messageOnly) {
    return (
      <section className="homepage-card homepage-card-message">
        {card.label && (
          <span className="homepage-card-label">
            {card.label}
          </span>
        )}

        <h2>{card.title}</h2>
        <p>{card.body}</p>

        {showButton && (
          <Link
            className="homepage-card-button"
            to={card.button_path}
          >
            {card.button_text} →
          </Link>
        )}
      </section>
    );
  }

  // Shows the image-only or video-only template
  if (mediaOnly) {
    return (
      <section className="homepage-card homepage-card-media-only">
        <h2>{card.title}</h2>
        <CardMedia card={card} />
      </section>
    );
  }

  // Shows the image/video with optional message template
  if (mediaMessage) {
    return (
      <section className="homepage-card homepage-card-with-message">
        <h2>{card.title}</h2>

        <div className="homepage-card-columns">
          <CardMedia card={card} />

          <div className="homepage-card-copy">
            {card.label && (
              <span className="homepage-card-label">
                {card.label}
              </span>
            )}

            {card.body && <p>{card.body}</p>}

            {showButton && (
              <Link
                className="homepage-card-button"
                to={card.button_path}
              >
                {card.button_text} →
              </Link>
            )}
          </div>
        </div>
      </section>
    );
  }

  return null;
}

// Loads published cards for one homepage location
function HomepageCards({ placement }) {
  const [cards, setCards] = useState([]);

  useEffect(() => {
    let active = true;

    // Gets cards in the order chosen by the administrator
    async function loadCards() {
      const { data, error } = await supabase
        .from("content_cards")
        .select(
          "id, title, label, body, card_type, image_path, video_url, button_text, button_path, placement, sort_order, created_at"
        )
        .eq("is_published", true)
        .eq("placement", placement)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });

      if (!active) return;

      if (error) {
        console.error(
          `Unable to load homepage cards for ${placement}:`,
          error
        );
        return;
      }

      setCards(data ?? []);
    }

    loadCards();

    return () => {
      active = false;
    };
  }, [placement]);

  // Hides the entire section if no cards are published
  if (cards.length === 0) {
    return null;
  }

  return (
    <div
      className="homepage-cards"
      aria-label="Community content"
    >
      {cards.map((card) => (
        <ContentCard key={card.id} card={card} />
      ))}
    </div>
  );
}

export default HomepageCards;
