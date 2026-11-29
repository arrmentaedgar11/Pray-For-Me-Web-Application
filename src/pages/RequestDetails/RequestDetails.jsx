
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";

// Supabase connection
import { supabase } from "../../lib/supabaseClient";

// Custom People Praying emblem
import peoplePrayingIcon from "../../assets/images/logos/Peoplepraying.png";

// Page styles
import "./RequestDetails.css";

// Displays a user's avatar, or initials when no image is available.
function CommentAvatar({ avatarUrl, name, fallback = "CM" }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [avatarUrl]);

  const initials = name?.trim()
    ? name.trim().split(/\s+/).slice(0, 2)
        .map((part) => part[0].toUpperCase()).join("")
    : fallback;

  return (
    <div className="request-details-comment-avatar">
      {avatarUrl && !failed ? (
        <img
          src={avatarUrl}
          alt=""
          className="request-details-comment-avatar-image"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}

// Displays a heart when a request has no public author photo.
function RequestAuthorAvatar({ avatarUrl }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [avatarUrl]);

  return (
    <div className="request-details-hero-icon">
      {avatarUrl && !failed ? (
        <img
          src={avatarUrl}
          alt=""
          className="request-details-hero-avatar-image"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <svg viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="1.6"
          strokeLinecap="round" strokeLinejoin="round"
          aria-hidden="true">
          <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />
        </svg>
      )}
    </div>
  );
}

function RequestDetails() {
  // Pulls requestId from the URL
  const { requestId } = useParams();

  // Stores the request
  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // Only non-anonymous requests get author details.
  const [requestAuthor, setRequestAuthor] = useState(null);
  // The signed-in user's own avatar appears in the comment box.
  const [currentUserAvatar, setCurrentUserAvatar] = useState("");

  // Tracks the user's prayer
  const [hasPrayed, setHasPrayed] = useState(false);
  const [prayerReady, setPrayerReady] = useState(false);
  const [submittingPrayer, setSubmittingPrayer] = useState(false);
  const [prayerError, setPrayerError] = useState("");
  const [prayerMessage, setPrayerMessage] = useState("");

  // Tracks comments
  const [comments, setComments] = useState([]);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentsError, setCommentsError] = useState("");
  const [commentText, setCommentText] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentMessage, setCommentMessage] = useState("");
  const [commentSort, setCommentSort] = useState("newest");

  // Tracks saved requests
  const [savedId, setSavedId] = useState(null);
  const [saveReady, setSaveReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  useEffect(() => {
    let active = true;

    // Loads the prayer request and user's prayer status
    async function loadRequest() {
      setLoading(true);
      setError("");
      setRequest(null);
      setRequestAuthor(null);
      setHasPrayed(false);
      setPrayerReady(false);
      setPrayerError("");
      setPrayerMessage("");
      setCurrentUserId(null);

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
            archive_at,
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

        // The database function checks anonymity and access server-side.
        // We never request an author's identity for anonymous posts.
        if (!data.is_anonymous) {
          const { data: authorRows, error: authorError } =
            await supabase.rpc("get_visible_request_author", {
              target_request_id: data.id,
            });

          if (!active) return;

          if (authorError) {
            console.error("Unable to load request author:", authorError);
          } else {
            setRequestAuthor(authorRows?.[0] ?? null);
          }
        }

        // Checks if this user already prayed
        const { data: userData, error: userError } =
          await supabase.auth.getUser();

        if (!active) return;

        if (userError || !userData.user) {
          setPrayerError("Please log in to pray for this request.");
          return;
        }

        setCurrentUserId(userData.user.id);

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

    return () => {
      active = false;
    };
  }, [requestId]);

  useEffect(() => {
    let active = true;
    setCurrentUserAvatar("");

    // Loads the signed-in user's public profile avatar for comment input.
    async function loadCurrentUserAvatar() {
      if (!currentUserId) return;
      const { data, error: avatarError } = await supabase
        .from("profiles")
        .select("avatar_url")
        .eq("id", currentUserId)
        .maybeSingle();

      if (!active) return;
      if (avatarError) {
        console.error("Unable to load your avatar:", avatarError);
        return;
      }
      setCurrentUserAvatar(data?.avatar_url ?? "");
    }

    loadCurrentUserAvatar();
    return () => { active = false; };
  }, [currentUserId]);

  useEffect(() => {
    let active = true;

    // Loads comments and author names
    async function loadComments() {
      setComments([]);
      setCommentsLoading(true);
      setCommentsError("");
      setCommentMessage("");
      setCommentText("");

      const { data, error: fetchError } = await supabase
        .from("prayer_comments")
        .select(`
          id,
          request_id,
          user_id,
          content,
          created_at,
          profiles (
            display_name,
            avatar_url
          )
        `)
        .eq("request_id", requestId)
        .order("created_at", { ascending: false });

      if (!active) return;

      if (fetchError) {
        console.error("Unable to load comments:", fetchError);
        setCommentsError("Unable to load comments.");
      } else {
        setComments(data ?? []);
      }

      setCommentsLoading(false);
    }

    loadComments();

    return () => {
      active = false;
    };
  }, [requestId]);

  useEffect(() => {
    let active = true;

    // Checks if the current request is saved
    async function loadSavedRequest() {
      setSavedId(null);
      setSaveReady(false);
      setSaveError("");
      setSaveMessage("");

      try {
        const { data: userData, error: userError } =
          await supabase.auth.getUser();

        if (!active) return;

        if (userError || !userData.user) {
          setSaveError("Please log in to save this request.");
          return;
        }

        const { data, error: savedError } = await supabase
          .from("saved_requests")
          .select("id")
          .eq("request_id", requestId)
          .eq("user_id", userData.user.id)
          .maybeSingle();

        if (!active) return;

        if (savedError) {
          console.error("Unable to check saved request:", savedError);
          setSaveError("Unable to check your saved requests.");
          return;
        }

        setSavedId(data?.id ?? null);
        setSaveReady(true);
      } catch (err) {
        if (!active) return;

        console.error("Saved request loading error:", err);
        setSaveError(
          "Something went wrong while checking this request."
        );
      }
    }

    loadSavedRequest();

    return () => {
      active = false;
    };
  }, [requestId]);

  // Refreshes the prayer count after a new prayer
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

  // Checks whether the request accepts new activity
  const requestAcceptsActivity = Boolean(
    request &&
      request.status === "active" &&
      new Date(request.archive_at).getTime() > Date.now()
  );

  const isArchived = Boolean(
    request &&
      (request.status === "archived" ||
        new Date(request.archive_at).getTime() <= Date.now())
  );

  // Records the user's prayer
  async function handlePray() {
    if (
      !request ||
      !prayerReady ||
      hasPrayed ||
      submittingPrayer ||
      !requestAcceptsActivity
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
        if (insertError.code === "23505") {
          setHasPrayed(true);
          setPrayerMessage(
            "You've already prayed for this request."
          );
          await refreshPrayerCount();
          return;
        }

        console.error("Unable to record prayer:", insertError);
        setPrayerError(
          "Unable to record your prayer. Please try again."
        );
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

  // Saves or removes a saved request
  async function handleSaveRequest() {
    if (
      !request ||
      !saveReady ||
      saving ||
      (isArchived && !savedId)
    ) {
      return;
    }

    const targetRequestId = request.id;

    setSaving(true);
    setSaveError("");
    setSaveMessage("");

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) {
        setSaveError("Please log in to save this request.");
        return;
      }

      if (savedId) {
        // Removes the saved bookmark
        const { data, error: deleteError } = await supabase
          .from("saved_requests")
          .delete()
          .eq("id", savedId)
          .eq("user_id", userData.user.id)
          .select("id");

        if (deleteError) {
          console.error(
            "Unable to remove saved request:",
            deleteError
          );
          setSaveError("Unable to remove this saved request.");
          return;
        }

        if (!data?.length) {
          setSaveError("Saved request could not be removed.");
          return;
        }

        setSavedId(null);
        setSaveMessage("Request removed from your saved list.");
      } else {
        // Saves the prayer request
        const { data, error: insertError } = await supabase
          .from("saved_requests")
          .insert({
            user_id: userData.user.id,
            request_id: targetRequestId,
          })
          .select("id")
          .single();

        if (insertError) {
          if (insertError.code === "23505") {
            const { data: existing, error: lookupError } =
              await supabase
                .from("saved_requests")
                .select("id")
                .eq("request_id", targetRequestId)
                .eq("user_id", userData.user.id)
                .maybeSingle();

            if (lookupError) {
              console.error(
                "Unable to check existing save:",
                lookupError
              );
              setSaveError("Unable to verify the saved request.");
              return;
            }

            if (existing) {
              setSavedId(existing.id);
              setSaveMessage("This request is already saved.");
            } else {
              setSaveError(
                "Unable to verify the saved request."
              );
            }

            return;
          }

          console.error("Unable to save request:", insertError);
          setSaveError(
            "Unable to save this request. Please try again."
          );
          return;
        }

        setSavedId(data.id);
        setSaveMessage("Prayer request saved successfully.");
      }
    } catch (err) {
      console.error("Saved request error:", err);
      setSaveError("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  // Saves a new comment
  async function handleCommentSubmit(event) {
    event.preventDefault();

    const content = commentText.trim();

    if (
      !request ||
      submittingComment ||
      !requestAcceptsActivity
    ) {
      return;
    }

    setCommentsError("");
    setCommentMessage("");

    if (!content || content.length > 1000) {
      setCommentsError(
        "Comments must be between 1 and 1000 characters."
      );
      return;
    }

    setSubmittingComment(true);

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) {
        setCommentsError("Please log in to post a comment.");
        return;
      }

      const { data, error: insertError } = await supabase
        .from("prayer_comments")
        .insert({
          request_id: request.id,
          user_id: userData.user.id,
          content,
        })
        .select(`
          id,
          request_id,
          user_id,
          content,
          created_at,
          profiles (
            display_name,
            avatar_url
          )
        `)
        .single();

      if (insertError) {
        console.error("Unable to post comment:", insertError);
        setCommentsError(
          "Unable to post your comment. Please try again."
        );
        return;
      }

      setComments((previous) => [data, ...previous]);
      setCommentText("");
      setCommentMessage("Your comment was posted.");
    } catch (err) {
      console.error("Comment submission error:", err);
      setCommentsError("Something went wrong. Please try again.");
    } finally {
      setSubmittingComment(false);
    }
  }

  // Formats request dates
  function formatDate(date) {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }

  // Formats comment timestamps
  function formatCommentDate(date) {
    return new Date(date).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  // Sorts comments without changing the original array
  const sortedComments = [...comments].sort((a, b) => {
    const difference =
      new Date(b.created_at).getTime() -
      new Date(a.created_at).getTime();

    return commentSort === "newest" ? difference : -difference;
  });

  return (
    <section className="request-details-page">
      {/* Back navigation */}
      <Link to="/requests" className="request-details-back">
        ← Back to Requests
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
        <div className="request-details-grid">
          <div className="request-details-main">
            {/* Request heading */}
            <div className="request-details-hero">
              {/* Author image and name. Anonymous requests never load an author. */}
              <div className="request-details-author">
                <RequestAuthorAvatar
                  avatarUrl={request.is_anonymous ? null : requestAuthor?.avatar_url}
                />
                <span className="request-details-author-name">
                  {request.is_anonymous
                    ? "Anonymous"
                    : requestAuthor?.display_name || "Community Member"}
                </span>
              </div>

              {/* Title and metadata only */}
              <div className="request-details-hero-content">
                <h1 className="request-details-title">
                  {request.title}
                </h1>

                <div className="request-details-meta">
                  <span className="request-details-category">
                    {request.categories?.name || "Other"}
                  </span>

                  <span>
                    {request.visibility === "private"
                      ? "Private"
                      : "Public"}
                  </span>

                  <span>
                    {formatDate(request.created_at)}
                  </span>

                  {request.is_anonymous && (
                    <span>Anonymous</span>
                  )}
                </div>
              </div>

              {/* Request actions */}
              <div className="request-details-actions">
                <button
                  type="button"
                  className={`request-details-save-button${
                    savedId ? " is-saved" : ""
                  }`}
                  onClick={handleSaveRequest}
                  disabled={
                    !saveReady ||
                    saving ||
                    (isArchived && !savedId)
                  }
                  aria-pressed={Boolean(savedId)}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 4h14v17l-7-4-7 4V4Z" />
                  </svg>

                  {saving
                    ? "Saving..."
                    : savedId
                      ? "Saved"
                      : "Save Request"}
                </button>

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
                    !requestAcceptsActivity
                  }
                >
                  {submittingPrayer
                    ? "Recording..."
                    : hasPrayed
                      ? "✓ Prayed"
                      : "🙏 I Prayed"}

                  <span>
                    ({request.prayed_count ?? 0})
                  </span>
                </button>
              </div>
            </div>

            {/* Action messages */}
            {saveMessage && (
              <p
                className="request-details-prayer-message"
                role="status"
              >
                {saveMessage}
              </p>
            )}

            {saveError && (
              <p
                className="request-details-prayer-error"
                role="alert"
              >
                {saveError}
              </p>
            )}

            {prayerMessage && (
              <p
                className="request-details-prayer-message"
                role="status"
              >
                {prayerMessage}
              </p>
            )}

            {prayerError && !isArchived && (
              <p
                className="request-details-prayer-error"
                role="alert"
              >
                {prayerError}
              </p>
            )}

            {/* Full details and comments */}
            <article className="request-details-card">
              <div className="request-details-content">
                <h2>Details</h2>

                <p>{request.details}</p>
              </div>

              {/* Optional scripture */}
              {request.scripture && (
                <div className="request-details-scripture">
                  <span className="request-details-scripture-icon">
                    ❧
                  </span>

                  <div>
                    <h3>Scripture</h3>

                    <p>{request.scripture}</p>
                  </div>
                </div>
              )}

              {/* Archived requests remain read-only */}
              {isArchived && (
                <p
                  className="request-details-comments-note"
                  role="status"
                >
                  This request is archived or has expired.
                  Its prayer history remains available, but new
                  prayers and comments are closed.
                </p>
              )}

              {/* Comments */}
              <section className="request-details-comments">
                <div className="request-details-comments-header">
                  <h2>
                    Comments ({comments.length})
                  </h2>

                  <select
                    aria-label="Sort comments"
                    value={commentSort}
                    onChange={(event) =>
                      setCommentSort(event.target.value)
                    }
                    className="request-details-comments-sort"
                  >
                    <option value="newest">
                      Newest
                    </option>

                    <option value="oldest">
                      Oldest
                    </option>
                  </select>
                </div>

                {/* Comment form */}
                {requestAcceptsActivity ? (
                  <form
                    className="request-details-comment-form"
                    onSubmit={handleCommentSubmit}
                  >
                    <CommentAvatar
                      avatarUrl={currentUserAvatar}
                      name={currentUserId ? "You" : "?"}
                      fallback="?"
                    />

                    <label
                      htmlFor="prayer-comment"
                      className="request-details-visually-hidden"
                    >
                      Write a comment
                    </label>

                    <input
                      id="prayer-comment"
                      type="text"
                      maxLength={1000}
                      value={commentText}
                      onChange={(event) =>
                        setCommentText(event.target.value)
                      }
                      placeholder="Write a comment..."
                      disabled={submittingComment}
                      className="request-details-comment-input"
                    />

                    <button
                      type="submit"
                      className="request-details-comment-submit"
                      disabled={
                        submittingComment ||
                        !commentText.trim()
                      }
                    >
                      {submittingComment
                        ? "Posting..."
                        : "Post"}
                    </button>
                  </form>
                ) : (
                  <p className="request-details-comments-note">
                    Comments are closed for this request.
                  </p>
                )}

                {commentMessage && (
                  <p
                    className="request-details-prayer-message"
                    role="status"
                  >
                    {commentMessage}
                  </p>
                )}

                {commentsError && (
                  <p
                    className="request-details-prayer-error"
                    role="alert"
                  >
                    {commentsError}
                  </p>
                )}

                {/* Comment list */}
                {commentsLoading ? (
                  <p
                    className="request-details-comments-note"
                    role="status"
                  >
                    Loading comments...
                  </p>
                ) : sortedComments.length === 0 ? (
                  <p className="request-details-comments-note">
                    No comments yet. Be the first to share
                    encouragement.
                  </p>
                ) : (
                  <div className="request-details-comments-list">
                    {sortedComments.map((comment) => {
                      const authorName =
                        comment.profiles?.display_name?.trim() ||
                        "Community Member";

                      return (
                        <div
                          key={comment.id}
                          className="request-details-comment-item"
                        >
                          <CommentAvatar
                            avatarUrl={comment.profiles?.avatar_url}
                            name={authorName}
                          />

                          <div className="request-details-comment-body">
                            <div className="request-details-comment-author">
                              <strong>
                                {authorName}
                              </strong>

                              <time dateTime={comment.created_at}>
                                {formatCommentDate(
                                  comment.created_at
                                )}
                              </time>
                            </div>

                            <p>{comment.content}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </article>
          </div>

          {/* Information sidebar */}
          <aside className="request-details-sidebar">
            <section className="request-details-info-card">
              <h2>Request Information</h2>

              <div className="request-details-info-row">
                <span>Status</span>

                <strong
                  className={`request-details-status ${
                    isArchived
                      ? "is-archived"
                      : request.status === "answered"
                        ? "is-answered"
                        : "is-active"
                  }`}
                >
                  {isArchived
                    ? "Archived"
                    : request.status}
                </strong>
              </div>

              <div className="request-details-info-row">
                <span>Category</span>

                <strong>
                  {request.categories?.name || "Other"}
                </strong>
              </div>

              <div className="request-details-info-row">
                <span>Visibility</span>

                <strong>
                  {request.visibility === "private"
                    ? "Private"
                    : "Public"}
                </strong>
              </div>

              <div className="request-details-info-row">
                <span>Created</span>

                <strong>
                  {formatDate(request.created_at)}
                </strong>
              </div>
            </section>

            {/* People Praying */}
            <section className="request-details-info-card">
              <div className="request-details-sidebar-heading">
                <h2>People Praying</h2>

                <span>
                  {request.prayed_count ?? 0}{" "}
                  {(request.prayed_count ?? 0) === 1
                    ? "person"
                    : "people"}
                </span>
              </div>

              <div className="request-details-praying-count">
                <img
                  src={peoplePrayingIcon}
                  alt=""
                  className="request-details-praying-icon"
                />

                <p>
                  Thank you for lifting this request in prayer.
                </p>
              </div>
            </section>
          </aside>
        </div>
      )}
    </section>
  );
}

export default RequestDetails;
