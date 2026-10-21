
import { useEffect, useState } from "react";
import { Link } from "react-router";

// Supabase connection
import { supabase } from "../../lib/supabaseClient";

// Page styles
import "./Requests.css";

function Requests() {
  // stores the prayer request and loading state. 
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    // Loads the prayer requests from Supabase
    async function loadRequests() {
      setLoading(true);
      setError("");

      const { data, error: fetchError } = await supabase
        .from("prayer_requests")
        .select(`
          id,
          title,
          details,
          visibility,
          is_anonymous,
          status,
          prayed_count,
          created_at,
          categories (
            name
          )
        `)
        .order("created_at", { ascending: false });

      if (!active) return;

      if (fetchError) {
        console.error("Unable to load requests:", fetchError);
        setError("Unable to load prayer requests. Please try again.");
        setRequests([]);
      } else {
        setRequests(data || []);
      }

      setLoading(false);
    }

    loadRequests();

    // Stops updates after leaving the page
    return () => {
      active = false;
    };
  }, []);

  // Changes the date format to be more readable for users. Example: "January 1, 2024"
  function formatDate(date) {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }

  return (
    <section className="requests-page">
      {/* Page heading */}
      <header className="requests-header">
        <div>
          <p className="requests-eyebrow">Prayer Community</p>

          <h1>Prayer Requests</h1>

          <p className="requests-description">
            Explore prayer requests and support others through prayer.
          </p>
        </div>

      </header>

      {/* Loading message */}
      {loading && (
        <p className="requests-message" role="status">
          Loading prayer requests...
        </p>
      )}

      {/* Error message */}
      {!loading && error && (
        <p className="requests-error" role="alert">
          {error}
        </p>
      )}

      {/* Empty request */}
      {!loading && !error && requests.length === 0 && (
        <div className="requests-empty">
          <h2>No prayer requests yet</h2>

          <p>
            There are no requests available to display right now.
          </p>

          <Link to="/add-request">
            Create a Prayer Request
          </Link>
        </div>
      )}

      {/* Prayer request cards */}
      {!loading && !error && requests.length > 0 && (
        <div className="requests-list">
          {requests.map((request) => (
            <article className="request-card" key={request.id}>
              <div className="request-card-top">
                <span className="request-category">
                  {request.categories?.name || "Other"}
                </span>

                <span className="request-status">
                  {request.status}
                </span>
              </div>

              <h2 className="request-card-title">
                {request.title}
              </h2>

              <p className="request-card-details">
                {request.details.length > 180
                  ? `${request.details.slice(0, 180)}...`
                  : request.details}
              </p>

              {request.is_anonymous && (
                <p className="request-anonymous">
                  Posted anonymously
                </p>
              )}

              {request.visibility === "private" && (
                <p className="request-private">
                  Private Request
                </p>
              )}

              <div className="request-card-footer">
                <div className="request-card-meta">
                  <span>{formatDate(request.created_at)}</span>

                  <span>
                    🙏 {request.prayed_count} prayers
                  </span>
                </div>

                <Link
                  to={`/requests/${request.id}`}
                  className="request-view-link"
                >
                  View Request →
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default Requests;
