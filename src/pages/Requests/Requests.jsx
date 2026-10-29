
import { useEffect, useState } from "react";
import { Link } from "react-router";

// Supabase connection
import { supabase } from "../../lib/supabaseClient";

// Page styles
import "./Requests.css";

const PAGE_SIZE = 10;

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
        const safeSearch = search.replace(
          /[^\p{L}\p{N}\s-]/gu,
          ""
        );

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
          .range(
            page * PAGE_SIZE,
            (page + 1) * PAGE_SIZE - 1
          );

        if (!active) return;

        if (fetchError) {
          console.error("Unable to load requests:", fetchError);
          setError(
            "Unable to load prayer requests. Please try again."
          );
          setRequests([]);
          setTotalCount(0);
        } else {
          setRequests(data ?? []);
          setTotalCount(count ?? 0);
        }
      } catch (err) {
        if (!active) return;

        console.error("Request loading error:", err);
        setError(
          "Unable to load prayer requests. Please try again."
        );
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
      month: "long",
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
          <p className="requests-eyebrow">
            Prayer Community
          </p>

          <h1>Prayer Requests</h1>

          <p className="requests-description">
            Explore prayer requests and support others through prayer.
          </p>
        </div>
      </header>

      {/* Search and filters */}
      <div className="requests-filters">
        <div className="requests-filter-field">
          <label htmlFor="requests-search">
            Search Prayer Requests
          </label>

          <input
            id="requests-search"
            type="search"
            placeholder="Search by title or prayer details..."
            value={searchInput}
            maxLength={100}
            onChange={(event) => {
              setSearchInput(event.target.value);
              setPage(0);
            }}
          />
        </div>

        <div className="requests-filter-grid">
          <div className="requests-filter-field">
            <label htmlFor="requests-category">
              Category
            </label>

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
                <option
                  key={category.id}
                  value={category.id}
                >
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div className="requests-filter-field">
            <label htmlFor="requests-status">
              Status
            </label>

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
            <label htmlFor="requests-sort">
              Sort By
            </label>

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
            <Link to="/add-request">
              Create a Prayer Request
            </Link>
          )}
        </div>
      )}

      {/* Prayer request cards */}
      {!loading && !error && requests.length > 0 && (
        <div className="requests-list">
          {requests.map((request) => (
            <article
              className="request-card"
              key={request.id}
            >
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

              <div className="request-card-footer">
                <div className="request-card-meta">
                  <span>
                    {formatDate(request.created_at)}
                  </span>

                  <span>
                    🙏 {request.prayed_count ?? 0} prayers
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
