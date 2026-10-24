
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";

// Supabase connection
import { supabase } from "../../lib/supabaseClient";

// Styles for the page
import "./RequestDetails.css";

function RequestDetails() {
  // Pulls requestId from the URL
  const { requestId } = useParams();

  // Stores the request
  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Tracks the user's prayer
  const [hasPrayed, setHasPrayed] = useState(false);
  const [prayerReady, setPrayerReady] = useState(false);
  const [submittingPrayer, setSubmittingPrayer] = useState(false);
  const [prayerError, setPrayerError] = useState("");
  const [prayerMessage, setPrayerMessage] = useState("");

  useEffect(() => {
    let active = true;

    // Loads the prayer request and user's prayer status
    async function loadRequest() {
      setLoading(true);
      setError("");
      setRequest(null);
      setHasPrayed(false);
      setPrayerReady(false);
      setPrayerError("");
      setPrayerMessage("");

      try {
        const { data, error: fetchError } = await supabase
          .from("prayer_requests")
          .select(`
            id,
            title,
            details,
            visibility,
            is_anonymous,
            status,
            scripture,
            prayed_count,
            created_at,
            categories (
              name
            )
          `)
          .eq("id", requestId)
          .maybeSingle();

        if (!active) return;

        if (fetchError) {
          console.error("Unable to load request:", fetchError);
          setError("Unable to load this prayer request.");
          return;
        }

        setRequest(data);

        if (!data) return;

        // Checks if this user already prayed
        const { data: userData, error: userError } =
          await supabase.auth.getUser();

        if (!active) return;

        if (userError || !userData.user) {
          setPrayerError("Please log in to pray for this request.");
          return;
        }

        const { data: interaction, error: interactionError } =
          await supabase
            .from("prayer_interactions")
            .select("id")
            .eq("request_id", requestId)
            .eq("user_id", userData.user.id)
            .maybeSingle();

        if (!active) return;

        if (interactionError) {
          console.error("Unable to check prayer:", interactionError);
          setPrayerError("Unable to check your prayer status.");
          return;
        }

        setHasPrayed(Boolean(interaction));
        setPrayerReady(true);
      } catch (err) {
        if (!active) return;

        console.error("Request loading error:", err);
        setError("Something went wrong while loading the request.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadRequest();

    // Stops updates once the user leaves the page
    return () => {
      active = false;
    };
  }, [requestId]);

  // Refreshes the count after a prayer
  async function refreshPrayerCount() {
    const { data, error: countError } = await supabase
      .from("prayer_requests")
      .select("prayed_count")
      .eq("id", requestId)
      .single();

    if (countError) {
      console.error("Unable to refresh prayer count:", countError);
      setPrayerError("Prayer recorded, but the count could not refresh.");
      return;
    }

    setRequest((current) =>
      current?.id === requestId
        ? { ...current, prayed_count: data.prayed_count }
        : current
    );
  }

  // Records the user's prayer
  async function handlePray() {
    if (
      !request ||
      !prayerReady ||
      hasPrayed ||
      submittingPrayer ||
      request.status !== "active"
    ) {
      return;
    }

    setSubmittingPrayer(true);
    setPrayerError("");
    setPrayerMessage("");

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) {
        setPrayerError("Please log in to pray for this request.");
        return;
      }

      const { error: insertError } = await supabase
        .from("prayer_interactions")
        .insert({
          request_id: requestId,
          user_id: userData.user.id,
        });

      if (insertError) {
        // The database prevents duplicate prayers
        if (insertError.code === "23505") {
          setHasPrayed(true);
          setPrayerMessage("You've already prayed for this request.");
          await refreshPrayerCount();
          return;
        }

        console.error("Unable to record prayer:", insertError);
        setPrayerError("Unable to record your prayer. Please try again.");
        return;
      }

      setHasPrayed(true);
      setPrayerMessage("Thank you for praying!");
      await refreshPrayerCount();
    } catch (err) {
      console.error("Prayer submission error:", err);
      setPrayerError("Something went wrong. Please try again.");
    } finally {
      setSubmittingPrayer(false);
    }
  }

  // Formats the date
  function formatDate(date) {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }

  return (
    <section className="request-details-page">
      {/* Back navigation */}
      <Link to="/requests" className="request-details-back">
        ← Back to Prayer Requests
      </Link>

      {/* Loading message */}
      {loading && (
        <p className="request-details-message" role="status">
          Loading prayer request...
        </p>
      )}

      {/* Error message */}
      {!loading && error && (
        <div className="request-details-error" role="alert">
          <p>{error}</p>
        </div>
      )}

      {/* Request not found */}
      {!loading && !error && !request && (
        <div className="request-details-empty">
          <h2>Request Not Found</h2>

          <p>
            This prayer request does not exist or is not available
            to your account.
          </p>

          <Link to="/requests">
            Return to Prayer Requests
          </Link>
        </div>
      )}

      {/* Selected prayer request */}
      {!loading && !error && request && (
        <article className="request-details-card">
          {/* Category and status */}
          <div className="request-details-top">
            <span className="request-details-category">
              {request.categories?.name || "Other"}
            </span>

            <span className="request-details-status">
              {request.status}
            </span>
          </div>

          {/* Request title */}
          <h1 className="request-details-title">
            {request.title}
          </h1>

          {/* Request information */}
          <div className="request-details-meta">
            <span>{formatDate(request.created_at)}</span>

            <span>
              {request.visibility === "private"
                ? "Private Request"
                : "Public Request"}
            </span>

            {request.is_anonymous && (
              <span>Posted anonymously</span>
            )}
          </div>

          {/* Prayer details */}
          <div className="request-details-content">
            <h2>Prayer Details</h2>

            <p>{request.details}</p>
          </div>

          {/* Optional scripture */}
          {request.scripture && (
            <div className="request-details-scripture">
              <p className="request-details-scripture-label">
                SCRIPTURE
              </p>

              <p>{request.scripture}</p>
            </div>
          )}

          {/* Prayer count and action */}
          <div className="request-details-footer">
            <span className="request-details-prayer-count">
              🙏 {request.prayed_count ?? 0} prayers
            </span>

            <button
              type="button"
              className={`request-details-pray-button${
                hasPrayed ? " is-prayed" : ""
              }`}
              onClick={handlePray}
              disabled={
                !prayerReady ||
                hasPrayed ||
                submittingPrayer ||
                request.status !== "active"
              }
            >
              {submittingPrayer
                ? "Recording..."
                : hasPrayed
                  ? "✓ Prayed"
                  : "🙏 I Prayed"}
            </button>
          </div>

          {prayerMessage && (
            <p className="request-details-prayer-message" role="status">
              {prayerMessage}
            </p>
          )}

          {prayerError && (
            <p className="request-details-prayer-error" role="alert">
              {prayerError}
            </p>
          )}
        </article>
      )}
    </section>
  );
}

export default RequestDetails;
