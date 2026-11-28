import { useEffect, useState } from "react";
import { Link } from "react-router";

// Supabase connection
import { supabase } from "../../lib/supabaseClient";

// Praying count icon
import peoplePrayingIcon from "../../assets/images/logos/peoplepraying.png";

// Page styles
import "./Requests.css";

const PAGE_SIZE = 10;

// Shows an author's picture, or a heart when a picture is unavailable.
// Anonymous requests never receive an author's picture from our API.
function RequestAvatar({ avatarUrl }) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    // Reset the fallback when the avatar changes.
    setImageFailed(false);
  }, [avatarUrl]);

  return (
    <span className="request-card-icon" aria-hidden="true">
      {avatarUrl && !imageFailed ? (
        <img
          className="request-card-avatar"
          src={avatarUrl}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />
        </svg>
      )}
    </span>
  );
}

function Requests() {
  // Stores prayer requests and loading state
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Stores available categories
  const [categories, setCategories] = useState([]);
  const [categoriesError, setCategoriesError] = useState("");

  // Tracks search and filters
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("newest");

  // Tracks pagination
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => {
    let active = true;

    // Loads active categories from Supabase
    async function loadCategories() {
      const { data, error: fetchError } = await supabase
        .from("categories")
        .select("id, name")
        .eq("is_active", true)
        .order("name", { ascending: true });

      if (!active) return;

      if (fetchError) {
        console.error("Unable to load categories:", fetchError);
        setCategoriesError("Unable to load categories.");
        setCategories([]);
      } else {
        setCategories(data ?? []);
        setCategoriesError("");
      }
    }

    loadCategories();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    // Delays searching until the user stops typing
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim());
    }, 350);

    return () => clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    let active = true;

    // Loads public prayer requests using server-side filters
    async function loadRequests() {
      setLoading(true);
      setError("");

      try {
        let query = supabase
          .from("prayer_requests")
          .select(
            `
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
            `,
            { count: "exact" }
          )
          .eq("visibility", "public")
          .in("status", ["active", "answered"])
          .gt("archive_at", new Date().toISOString());

        if (categoryFilter !== "all") {
          query = query.eq("category_id", categoryFilter);
        }

        if (statusFilter !== "all") {
          query = query.eq("status", statusFilter);
        }

        // Removes filter syntax characters from user searches
        const safeSearch = search.replace(/[^\p{L}\p{N}\s-]/gu, "");

        if (safeSearch) {
          query = query.or(
            `title.ilike.%${safeSearch}%,details.ilike.%${safeSearch}%`
          );
        }

        const { data, error: fetchError, count } = await query
          .order("created_at", {
            ascending: sortOrder === "oldest",
          })
          .order("id", {
            ascending: sortOrder === "oldest",
          })
          .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

        if (!active) return;

        if (fetchError) {
          console.error("Unable to load requests:", fetchError);
          setError("Unable to load prayer requests. Please try again.");
          setRequests([]);
          setTotalCount(0);
        } else {
          // Ask the database only for avatars belonging to public,
          // non-anonymous requests on the current page.
          const pageRequests = data ?? [];
          const visibleIds = pageRequests
            .filter((request) => !request.is_anonymous)
            .map((request) => request.id);

          let authorsByRequest = new Map();

          if (visibleIds.length > 0) {
            const { data: authorRows, error: authorError } =
              await supabase.rpc("get_public_request_authors", {
                request_ids: visibleIds,
              });

            if (!active) return;

            if (authorError) {
              // The listing still works even if author info cannot load.
              console.error("Unable to load request authors:", authorError);
            } else {
              authorsByRequest = new Map(
                (authorRows ?? []).map((row) => [row.request_id, row])
              );
            }
          }

          if (!active) return;

          setRequests(
            pageRequests.map((request) => ({
              ...request,
              // Never attach an avatar to an anonymous request.
              avatar_url: request.is_anonymous
                ? null
                : authorsByRequest.get(request.id)?.avatar_url ?? null,
              author_name: request.is_anonymous
                ? "Anonymous"
                : authorsByRequest.get(request.id)?.display_name ||
                  "Community Member",
            }))
          );
          setTotalCount(count ?? 0);
        }
      } catch (err) {
        if (!active) return;

        console.error("Request loading error:", err);
        setError("Unable to load prayer requests. Please try again.");
        setRequests([]);
        setTotalCount(0);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadRequests();

    return () => {
      active = false;
    };
  }, [search, categoryFilter, statusFilter, sortOrder, page]);

  // Clears all search and filter selections
  function handleClearFilters() {
    setSearchInput("");
    setSearch("");
    setCategoryFilter("all");
    setStatusFilter("all");
    setSortOrder("newest");
    setPage(0);
  }

  // Formats request dates
  function formatDate(date) {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  const hasFilters =
    searchInput.trim() !== "" ||
    categoryFilter !== "all" ||
    statusFilter !== "all" ||
    sortOrder !== "newest";

  return (
    <section className="requests-page">
      {/* Page heading */}
      <header className="requests-header">
        <div>
          <h1>Requests</h1>

          <p className="requests-description">
            Browse and pray for requests from the community.
          </p>
        </div>

        <Link to="/add-request" className="requests-add-button">
          <span aria-hidden="true">＋</span>
          Submit Prayer Request
        </Link>
      </header>

      {/* Search and filters */}
      <div className="requests-filters">
        <div className="requests-filter-grid">
          <div className="requests-filter-field requests-search-field">
            <label htmlFor="requests-search">Search Prayer Requests</label>

            <div className="requests-search-wrap">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="10.5" cy="10.5" r="6.5" />
                <path d="m16 16 5 5" />
              </svg>

              <input
                id="requests-search"
                type="search"
                placeholder="Search requests..."
                value={searchInput}
                maxLength={100}
                onChange={(event) => {
                  setSearchInput(event.target.value);
                  setPage(0);
                }}
              />
            </div>
          </div>

          <div className="requests-filter-field">
            <label htmlFor="requests-category">Category</label>

            <select
              id="requests-category"
              value={categoryFilter}
              onChange={(event) => {
                setCategoryFilter(event.target.value);
                setPage(0);
              }}
            >
              <option value="all">All Categories</option>

              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div className="requests-filter-field">
            <label htmlFor="requests-status">Status</label>

            <select
              id="requests-status"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(0);
              }}
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="answered">Answered</option>
            </select>
          </div>

          <div className="requests-filter-field">
            <label htmlFor="requests-sort">Sort By</label>

            <select
              id="requests-sort"
              value={sortOrder}
              onChange={(event) => {
                setSortOrder(event.target.value);
                setPage(0);
              }}
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>
        </div>

        <div className="requests-filter-bottom">
          <span className="requests-results-count">
            {loading
              ? "Searching prayer requests..."
              : `${totalCount} ${
                  totalCount === 1 ? "request" : "requests"
                } found`}
          </span>

          <button
            type="button"
            className="requests-clear-button"
            onClick={handleClearFilters}
            disabled={!hasFilters}
          >
            Clear Filters
          </button>
        </div>

        {categoriesError && (
          <p className="requests-filter-error" role="alert">
            {categoriesError}
          </p>
        )}
      </div>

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

      {/* Empty request list */}
      {!loading && !error && requests.length === 0 && (
        <div className="requests-empty">
          <h2>
            {hasFilters
              ? "No matching prayer requests"
              : "No prayer requests yet"}
          </h2>

          <p>
            {hasFilters
              ? "Try changing your search or filters to see more requests."
              : "There are no requests available to display right now."}
          </p>

          {hasFilters ? (
            <button
              type="button"
              className="requests-clear-button"
              onClick={handleClearFilters}
            >
              Clear Filters
            </button>
          ) : (
            <Link to="/add-request">Create a Prayer Request</Link>
          )}
        </div>
      )}

      {/* Entire prayer card opens Request Details */}
      {!loading && !error && requests.length > 0 && (
        <div className="requests-list">
          {requests.map((request) => (
            <Link
              to={`/requests/${request.id}`}
              className="request-card"
              key={request.id}
              aria-label={`View prayer request: ${request.title}`}
            >
              {/* Keep the author name directly beneath the photo. */}
              <span className="request-card-author">
                <RequestAvatar
                  avatarUrl={request.is_anonymous ? null : request.avatar_url}
                />
                <span className="request-card-author-name">
                  {request.is_anonymous ? "Anonymous" : request.author_name}
                </span>
              </span>

              <span className="request-card-content">
                <span className="request-card-title">{request.title}</span>

                <span className="request-card-details">
                  {request.details.length > 160
                    ? `${request.details.slice(0, 160)}...`
                    : request.details}
                </span>

                <span className="request-card-meta">
                  <span className="request-category">
                    {request.categories?.name || "Other"}
                  </span>

                  <span>{formatDate(request.created_at)}</span>

                  {request.is_anonymous && <span>Anonymous</span>}

                  {request.status === "answered" && (
                    <span className="request-answered-label">Answered</span>
                  )}
                </span>
              </span>

              <span className="request-card-side">
                <span className="request-prayer-count">
                  <img
                    src={peoplePrayingIcon}
                    alt=""
                    className="request-prayer-icon"
                  />

                  <span>{request.prayed_count ?? 0} praying</span>
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}

      {/* Pagination */}
      {!loading && !error && totalPages > 1 && (
        <nav
          className="requests-pagination"
          aria-label="Prayer request pages"
        >
          <button
            type="button"
            disabled={page === 0}
            onClick={() => setPage((previous) => previous - 1)}
          >
            Previous
          </button>

          <span>
            Page {page + 1} of {totalPages}
          </span>

          <button
            type="button"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((previous) => previous + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </section>
  );
}

export default Requests;