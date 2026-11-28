
import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { supabase } from "../../lib/supabaseClient";
import "./GlobalBackground.css";

const BUCKET = "featured-media";
const CONTENT_KEY = "application_background";

// Gets the URL of a stored background image
function getBackgroundUrl(path) {
  if (typeof path !== "string" || !path.trim()) {
    return "";
  }

  const { data } = supabase.storage
    .from(BUCKET)
    .getPublicUrl(path);

  return data?.publicUrl || "";
}

// Displays the same background across all application pages
function GlobalBackground({ children }) {
  const location = useLocation();

  // Stores the currently published background
  const [backgroundUrl, setBackgroundUrl] = useState("");

  // Loads the background whenever the page changes
  useEffect(() => {
    let active = true;

    // Gets the current background settings from Supabase
    async function loadBackground() {
      try {
        const { data, error } = await supabase
          .from("site_content")
          .select("content")
          .eq("content_key", CONTENT_KEY)
          .maybeSingle();

        if (error) {
          throw error;
        }

        if (!active) return;

        const settings = data?.content;

        // Shows the uploaded image when custom is selected
        if (
          settings?.background_type === "custom" &&
          typeof settings?.image_path === "string" &&
          settings.image_path.trim()
        ) {
          const url = getBackgroundUrl(
            settings.image_path
          );

          setBackgroundUrl(url);
        } else {
          // Restores the original background
          setBackgroundUrl("");
        }
      } catch (err) {
        console.error(
          "Unable to load application background:",
          err
        );

        // Uses the original background if loading fails
        if (active) {
          setBackgroundUrl("");
        }
      }
    }

    loadBackground();

    return () => {
      active = false;
    };
  }, [location.pathname]);

  const hasCustomBackground = Boolean(backgroundUrl);

  return (
    <div
      className={
        hasCustomBackground
          ? "app-background-shell has-custom-background"
          : "app-background-shell"
      }
    >
      {/* Fixed background behind the application */}
      <div
        className="global-background"
        aria-hidden="true"
        style={
          hasCustomBackground
            ? { backgroundImage: `url("${backgroundUrl}")` }
            : {}
        }
      />

      {/* Keeps all application pages above the background */}
      {children}
    </div>
  );
}

export default GlobalBackground;
