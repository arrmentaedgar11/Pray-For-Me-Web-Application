
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import "./AdminDashboard.css";

const PAGE_SIZE = 10;

function AdminDashboard() {
  // Stores the totals shown on the dashboard
  const [stats, setStats] = useState({
    users: 0,
    requests: 0,
    prayers: 0,
    comments: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Keeps track of prayer requests being moderated
  const [requests, setRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [requestsError, setRequestsError] = useState("");
  const [requestsMessage, setRequestsMessage] = useState("");
  const [requestPage, setRequestPage] = useState(1);
  const [requestTotal, setRequestTotal] = useState(0);
  const [requestRefresh, setRequestRefresh] = useState(0);
  const [expandedRequestId, setExpandedRequestId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingRequestId, setDeletingRequestId] = useState(null);

  // Keeps track of comments being moderated
  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentsError, setCommentsError] = useState("");
  const [commentsMessage, setCommentsMessage] = useState("");
  const [commentPage, setCommentPage] = useState(1);
  const [commentTotal, setCommentTotal] = useState(0);
  const [commentRefresh, setCommentRefresh] = useState(0);
  const [confirmCommentDeleteId, setConfirmCommentDeleteId] = useState(null);
  const [deletingCommentId, setDeletingCommentId] = useState(null);

  // Loads the community statistics when the page opens
  useEffect(() => {
    let active = true;

    // Gets the totals for users, requests, prayers, and comments
    async function loadDashboardStats() {
      setLoading(true);
      setError("");

      try {
        const [
          usersResult,
          requestsResult,
          prayersResult,
          commentsResult,
        ] = await Promise.all([
          supabase
            .from("profiles")
            .select("id", { count: "exact", head: true }),

          supabase
            .from("prayer_requests")
            .select("id", { count: "exact", head: true }),

          supabase
            .from("prayer_interactions")
            .select("id", { count: "exact", head: true }),

          supabase
            .from("prayer_comments")
            .select("id", { count: "exact", head: true }),
        ]);

        if (!active) return;

        const results = [
          usersResult,
          requestsResult,
          prayersResult,
          commentsResult,
        ];

        const failedResult = results.find(
          (result) => result.error
        );

        if (failedResult) {
          console.error(
            "Unable to load dashboard statistics:",
            failedResult.error
          );

          setError(
            "Unable to load community statistics. Please try again."
          );
          return;
        }

        setStats({
          users: usersResult.count ?? 0,
          requests: requestsResult.count ?? 0,
          prayers: prayersResult.count ?? 0,
          comments: commentsResult.count ?? 0,
        });
      } catch (err) {
        if (!active) return;

        console.error("Dashboard statistics error:", err);
        setError(
          "Something went wrong while loading statistics."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDashboardStats();

    // Stops updates if I leave the page
    return () => {
      active = false;
    };
  }, []);

  // Loads prayer requests and updates when I change pages
  useEffect(() => {
    let active = true;

    // Gets prayer requests from Supabase for moderation
    async function loadPrayerRequests() {
      setRequestsLoading(true);
      setRequestsError("");

      const start = (requestPage - 1) * PAGE_SIZE;

      try {
        // The database function checks administrator access before
        // returning any ownership identifiers (including user_id).
        // The separate count query only reads the non-sensitive id field.
        const [moderationResult, countResult] = await Promise.all([
          supabase.rpc("get_admin_prayer_requests", {
            p_limit: PAGE_SIZE,
            p_offset: start,
          }),
          supabase
            .from("prayer_requests")
            .select("id", { count: "exact", head: true }),
        ]);

        if (!active) return;

        if (moderationResult.error || countResult.error) {
          console.error(
            "Unable to load requests for moderation:",
            moderationResult.error || countResult.error
          );

          setRequestsError(
            "Unable to load prayer requests. Please try again."
          );
          setRequests([]);
          setRequestTotal(0);
          return;
        }

        setRequests(moderationResult.data ?? []);
        setRequestTotal(countResult.count ?? 0);
      } catch (err) {
        if (!active) return;

        console.error("Request moderation error:", err);
        setRequestsError(
          "Something went wrong while loading prayer requests."
        );
        setRequests([]);
      } finally {
        if (active) {
          setRequestsLoading(false);
        }
      }
    }

    loadPrayerRequests();

    // Prevents updates after leaving the page
    return () => {
      active = false;
    };
  }, [requestPage, requestRefresh]);

  // Loads comments and updates when I change pages
  useEffect(() => {
    let active = true;

    // Gets comments from Supabase for moderation
    async function loadPrayerComments() {
      setCommentsLoading(true);
      setCommentsError("");

      const start = (commentPage - 1) * PAGE_SIZE;
      const end = start + PAGE_SIZE - 1;

      try {
        const { data, count, error: fetchError } =
          await supabase
            .from("prayer_comments")
            .select(
              "id, request_id, user_id, content, created_at, prayer_requests(title)",
              { count: "exact" }
            )
            .order("created_at", { ascending: false })
            .range(start, end);

        if (!active) return;

        if (fetchError) {
          console.error(
            "Unable to load comments for moderation:",
            fetchError
          );

          setCommentsError(
            "Unable to load prayer comments. Please try again."
          );
          setComments([]);
          return;
        }

        setComments(data ?? []);
        setCommentTotal(count ?? 0);
      } catch (err) {
        if (!active) return;

        console.error("Comment moderation error:", err);
        setCommentsError(
          "Something went wrong while loading comments."
        );
        setComments([]);
      } finally {
        if (active) {
          setCommentsLoading(false);
        }
      }
    }

    loadPrayerComments();

    // Prevents updates after leaving the page
    return () => {
      active = false;
    };
  }, [commentPage, commentRefresh]);

  // Adds commas to large numbers
  function formatCount(value) {
    return value.toLocaleString("en-US");
  }

  // Makes dates easier to read
  function formatDate(value) {
    if (!value) return "Not available";

    return new Date(value).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  // Opens the confirmation before deleting a request
  function handleDeletePrompt(requestId) {
    if (deletingRequestId !== null) return;

    setConfirmDeleteId(requestId);
    setRequestsError("");
    setRequestsMessage("");
  }

  // Closes the request deletion confirmation
  function handleCancelDelete() {
    if (deletingRequestId !== null) return;

    setConfirmDeleteId(null);
  }

  // Permanently deletes a prayer request from Supabase
  async function handleDeleteRequest(requestId) {
    if (
      confirmDeleteId !== requestId ||
      deletingRequestId !== null
    ) {
      return;
    }

    const selectedRequest = requests.find(
      (request) => request.id === requestId
    );

    if (!selectedRequest) return;

    setDeletingRequestId(requestId);
    setRequestsError("");
    setRequestsMessage("");

    try {
      const { data, error: deleteError } =
        await supabase
          .from("prayer_requests")
          .delete()
          .eq("id", requestId)
          .select("id");

      if (deleteError) {
        console.error(
          "Unable to moderate prayer request:",
          deleteError
        );

        setRequestsError(
          "Unable to delete this request. Please try again."
        );
        return;
      }

      if (data?.length !== 1) {
        setRequestsError(
          "The request was not deleted. Please verify administrator access."
        );
        return;
      }

      // Removes the deleted request from the page
      setRequests((previous) =>
        previous.filter(
          (request) => request.id !== requestId
        )
      );

      // Updates the request total
      setStats((previous) => ({
        ...previous,
        requests: Math.max(0, previous.requests - 1),
      }));

      setRequestTotal((previous) =>
        Math.max(0, previous - 1)
      );

      setConfirmDeleteId(null);
      setExpandedRequestId(null);
      setRequestsMessage(
        `"${selectedRequest.title}" was permanently deleted.`
      );

      // Reloads comments in case the request had comments
      setCommentPage(1);
      setCommentRefresh((previous) => previous + 1);

      // Updates the request list after deletion
      if (requests.length === 1 && requestPage > 1) {
        setRequestPage((previous) => previous - 1);
      } else {
        setRequestRefresh((previous) => previous + 1);
      }
    } catch (err) {
      console.error("Request deletion error:", err);
      setRequestsError(
        "Something went wrong while deleting this request."
      );
    } finally {
      setDeletingRequestId(null);
    }
  }

  // Opens the confirmation before deleting a comment
  function handleCommentDeletePrompt(commentId) {
    if (deletingCommentId !== null) return;

    setConfirmCommentDeleteId(commentId);
    setCommentsError("");
    setCommentsMessage("");
  }

  // Closes the comment deletion confirmation
  function handleCancelCommentDelete() {
    if (deletingCommentId !== null) return;

    setConfirmCommentDeleteId(null);
  }

  // Permanently deletes a comment from Supabase
  async function handleDeleteComment(commentId) {
    if (
      confirmCommentDeleteId !== commentId ||
      deletingCommentId !== null
    ) {
      return;
    }

    const selectedComment = comments.find(
      (comment) => comment.id === commentId
    );

    if (!selectedComment) return;

    setDeletingCommentId(commentId);
    setCommentsError("");
    setCommentsMessage("");

    try {
      const { data, error: deleteError } =
        await supabase
          .from("prayer_comments")
          .delete()
          .eq("id", commentId)
          .select("id");

      if (deleteError) {
        console.error(
          "Unable to moderate comment:",
          deleteError
        );

        setCommentsError(
          "Unable to delete this comment. Please try again."
        );
        return;
      }

      if (data?.length !== 1) {
        setCommentsError(
          "The comment was not deleted. Please verify administrator access."
        );
        return;
      }

      // Removes the deleted comment from the page
      setComments((previous) =>
        previous.filter(
          (comment) => comment.id !== commentId
        )
      );

      // Updates the comment total
      setStats((previous) => ({
        ...previous,
        comments: Math.max(0, previous.comments - 1),
      }));

      setCommentTotal((previous) =>
        Math.max(0, previous - 1)
      );

      setConfirmCommentDeleteId(null);
      setCommentsMessage(
        "The comment was permanently deleted."
      );

      // Updates the comment list after deletion
      if (comments.length === 1 && commentPage > 1) {
        setCommentPage((previous) => previous - 1);
      } else {
        setCommentRefresh((previous) => previous + 1);
      }
    } catch (err) {
      console.error("Comment deletion error:", err);
      setCommentsError(
        "Something went wrong while deleting this comment."
      );
    } finally {
      setDeletingCommentId(null);
    }
  }

  // Calculates how many pages of requests there are
  const totalPages = Math.max(
    1,
    Math.ceil(requestTotal / PAGE_SIZE)
  );

  // Calculates how many pages of comments there are
  const totalCommentPages = Math.max(
    1,
    Math.ceil(commentTotal / PAGE_SIZE)
  );

  return (
    <section className="admin-page">
      {/* Dashboard heading */}
      <header className="admin-page-header">
        <div>
          <span className="admin-page-label">
            Administration
          </span>

          <h1>Admin Dashboard</h1>

          <p>
            Manage the Pray 4 Me community and application content.
          </p>
        </div>
      </header>

      {/* Community statistics */}
      <div className="admin-stats">
        <article className="admin-stat-card">
          <span className="admin-stat-icon" aria-hidden="true">
            ♙
          </span>

          <div>
            <strong>
              {loading || error
                ? "—"
                : formatCount(stats.users)}
            </strong>

            <span>Total Users</span>
          </div>
        </article>

        <article className="admin-stat-card">
          <span className="admin-stat-icon" aria-hidden="true">
            ♡
          </span>

          <div>
            <strong>
              {loading || error
                ? "—"
                : formatCount(stats.requests)}
            </strong>

            <span>Prayer Requests</span>
          </div>
        </article>

        <article className="admin-stat-card">
          <span className="admin-stat-icon" aria-hidden="true">
            🙏
          </span>

          <div>
            <strong>
              {loading || error
                ? "—"
                : formatCount(stats.prayers)}
            </strong>

            <span>Prayers Offered</span>
          </div>
        </article>

        <article className="admin-stat-card">
          <span className="admin-stat-icon" aria-hidden="true">
            ☷
          </span>

          <div>
            <strong>
              {loading || error
                ? "—"
                : formatCount(stats.comments)}
            </strong>

            <span>Comments</span>
          </div>
        </article>
      </div>

      {/* Shows loading or database errors */}
      {loading && (
        <p className="admin-stats-message" role="status">
          Loading community statistics...
        </p>
      )}

      {error && (
        <p className="admin-stats-error" role="alert">
          {error}
        </p>
      )}

      {/* Prayer request moderation */}
      <div className="admin-moderation-card">
        <div className="admin-moderation-header">
          <div>
            <h2>Prayer Request Moderation</h2>
            <p>
              Review requests from across the community,
              including private and archived requests.
            </p>
          </div>

          <span className="admin-moderation-count">
            {requestTotal} total requests
          </span>
        </div>

        {requestsMessage && (
          <p
            className="admin-moderation-success"
            role="status"
          >
            {requestsMessage}
          </p>
        )}

        {requestsError && (
          <p
            className="admin-stats-error"
            role="alert"
          >
            {requestsError}
          </p>
        )}

        {requestsLoading ? (
          <p className="admin-moderation-empty" role="status">
            Loading prayer requests...
          </p>
        ) : requestsError ? null : requests.length === 0 ? (
          <p className="admin-moderation-empty">
            No prayer requests found.
          </p>
        ) : (
          <div className="admin-moderation-list">
            {requests.map((request) => {
              const isExpanded =
                expandedRequestId === request.id;

              return (
                <article
                  className="admin-moderation-item"
                  key={request.id}
                >
                  <div className="admin-moderation-item-header">
                    <div className="admin-moderation-info">
                      <h3>{request.title}</h3>

                      <div className="admin-moderation-meta">
                        <span>
                          {request.visibility === "private"
                            ? "Private"
                            : "Public"}
                        </span>

                        <span>
                          {request.status}
                        </span>

                        {request.is_anonymous && (
                          <span>Anonymous</span>
                        )}

                        <span>
                          {formatDate(request.created_at)}
                        </span>
                      </div>
                    </div>

                    <div className="admin-moderation-actions">
                      <button
                        type="button"
                        className="admin-review-button"
                        aria-expanded={isExpanded}
                        onClick={() => {
                          setExpandedRequestId(
                            isExpanded ? null : request.id
                          );
                          setConfirmDeleteId(null);
                        }}
                      >
                        {isExpanded
                          ? "Hide Details"
                          : "Review"}
                      </button>

                      <button
                        type="button"
                        className="admin-delete-button"
                        disabled={deletingRequestId !== null}
                        onClick={() =>
                          handleDeletePrompt(request.id)
                        }
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  {/* Shows the full request when reviewing */}
                  {isExpanded && (
                    <div className="admin-moderation-details">
                      <h4>Prayer Request Details</h4>
                      <p>{request.details}</p>

                      {request.scripture && (
                        <div className="admin-moderation-scripture">
                          <strong>Scripture</strong>
                          <p>{request.scripture}</p>
                        </div>
                      )}

                      <div className="admin-moderation-record">
                        <span>
                          <strong>Request ID:</strong>{" "}
                          {request.id}
                        </span>

                        <span>
                          <strong>Owner ID:</strong>{" "}
                          {request.user_id}
                        </span>

                        <span>
                          <strong>Prayer Count:</strong>{" "}
                          {request.prayed_count ?? 0}
                        </span>

                        <span>
                          <strong>Archive Date:</strong>{" "}
                          {formatDate(request.archive_at)}
                        </span>

                        {request.answered_at && (
                          <span>
                            <strong>Answered:</strong>{" "}
                            {formatDate(request.answered_at)}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Confirms before permanently deleting a request */}
                  {confirmDeleteId === request.id && (
                    <div
                      className="admin-delete-confirmation"
                      role="alertdialog"
                      aria-labelledby={`admin-delete-title-${request.id}`}
                      aria-describedby={`admin-delete-description-${request.id}`}
                    >
                      <h4
                        id={`admin-delete-title-${request.id}`}
                      >
                        Permanently delete this prayer request?
                      </h4>

                      <p
                        id={`admin-delete-description-${request.id}`}
                      >
                        This will permanently remove the
                        request from the community. This
                        action cannot be undone.
                      </p>

                      <p className="admin-delete-target">
                        {request.title}
                      </p>

                      <div className="admin-delete-confirm-actions">
                        <button
                          type="button"
                          className="admin-cancel-button"
                          disabled={deletingRequestId !== null}
                          onClick={handleCancelDelete}
                        >
                          Cancel
                        </button>

                        <button
                          type="button"
                          className="admin-confirm-delete-button"
                          disabled={deletingRequestId !== null}
                          onClick={() =>
                            handleDeleteRequest(request.id)
                          }
                        >
                          {deletingRequestId === request.id
                            ? "Deleting..."
                            : "Yes, Delete Request"}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {/* Request list pagination */}
        {requestTotal > PAGE_SIZE && (
          <div className="admin-moderation-pagination">
            <button
              type="button"
              disabled={
                requestPage === 1 ||
                requestsLoading ||
                deletingRequestId !== null
              }
              onClick={() => {
                setRequestPage((previous) => previous - 1);
                setExpandedRequestId(null);
                setConfirmDeleteId(null);
              }}
            >
              Previous
            </button>

            <span>
              Page {requestPage} of {totalPages}
            </span>

            <button
              type="button"
              disabled={
                requestPage >= totalPages ||
                requestsLoading ||
                deletingRequestId !== null
              }
              onClick={() => {
                setRequestPage((previous) => previous + 1);
                setExpandedRequestId(null);
                setConfirmDeleteId(null);
              }}
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* Comment moderation */}
      <div className="admin-moderation-card">
        <div className="admin-moderation-header">
          <div>
            <h2>Comment Moderation</h2>

            <p>
              Review comments posted across the community
              and remove inappropriate content.
            </p>
          </div>

          <span className="admin-moderation-count">
            {commentTotal} total comments
          </span>
        </div>

        {commentsMessage && (
          <p
            className="admin-moderation-success"
            role="status"
          >
            {commentsMessage}
          </p>
        )}

        {commentsError && (
          <p
            className="admin-stats-error"
            role="alert"
          >
            {commentsError}
          </p>
        )}

        {commentsLoading ? (
          <p className="admin-moderation-empty" role="status">
            Loading comments...
          </p>
        ) : commentsError ? null : comments.length === 0 ? (
          <p className="admin-moderation-empty">
            No prayer comments found.
          </p>
        ) : (
          <div className="admin-moderation-list">
            {comments.map((comment) => (
              <article
                className="admin-moderation-item"
                key={comment.id}
              >
                <div className="admin-moderation-item-header">
                  <div className="admin-moderation-info">
                    <h3>
                      {comment.prayer_requests?.title ||
                        "Prayer Request"}
                    </h3>

                    <div className="admin-moderation-meta">
                      <span>Comment</span>

                      <span>
                        {formatDate(comment.created_at)}
                      </span>
                    </div>
                  </div>

                  <div className="admin-moderation-actions">
                    <button
                      type="button"
                      className="admin-delete-button"
                      disabled={deletingCommentId !== null}
                      onClick={() =>
                        handleCommentDeletePrompt(comment.id)
                      }
                    >
                      Delete Comment
                    </button>
                  </div>
                </div>

                {/* Displays the comment and its information */}
                <div className="admin-moderation-details">
                  <h4>Comment</h4>

                  <p>{comment.content}</p>

                  <div className="admin-moderation-record">
                    <span>
                      <strong>Comment ID:</strong>{" "}
                      {comment.id}
                    </span>

                    <span>
                      <strong>Request ID:</strong>{" "}
                      {comment.request_id}
                    </span>

                    <span>
                      <strong>Author ID:</strong>{" "}
                      {comment.user_id}
                    </span>
                  </div>
                </div>

                {/* Confirms before permanently deleting a comment */}
                {confirmCommentDeleteId === comment.id && (
                  <div
                    className="admin-delete-confirmation"
                    role="alertdialog"
                    aria-labelledby={`comment-delete-title-${comment.id}`}
                    aria-describedby={`comment-delete-description-${comment.id}`}
                  >
                    <h4
                      id={`comment-delete-title-${comment.id}`}
                    >
                      Permanently delete this comment?
                    </h4>

                    <p
                      id={`comment-delete-description-${comment.id}`}
                    >
                      This comment will be removed from the
                      prayer request. This action cannot be undone.
                    </p>

                    <p className="admin-delete-target">
                      {comment.content}
                    </p>

                    <div className="admin-delete-confirm-actions">
                      <button
                        type="button"
                        className="admin-cancel-button"
                        disabled={deletingCommentId !== null}
                        onClick={handleCancelCommentDelete}
                      >
                        Cancel
                      </button>

                      <button
                        type="button"
                        className="admin-confirm-delete-button"
                        disabled={deletingCommentId !== null}
                        onClick={() =>
                          handleDeleteComment(comment.id)
                        }
                      >
                        {deletingCommentId === comment.id
                          ? "Deleting..."
                          : "Yes, Delete Comment"}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}

        {/* Comment list pagination */}
        {commentTotal > PAGE_SIZE && (
          <div className="admin-moderation-pagination">
            <button
              type="button"
              disabled={
                commentPage === 1 ||
                commentsLoading ||
                deletingCommentId !== null
              }
              onClick={() => {
                setCommentPage((previous) => previous - 1);
                setConfirmCommentDeleteId(null);
              }}
            >
              Previous
            </button>

            <span>
              Page {commentPage} of {totalCommentPages}
            </span>

            <button
              type="button"
              disabled={
                commentPage >= totalCommentPages ||
                commentsLoading ||
                deletingCommentId !== null
              }
              onClick={() => {
                setCommentPage((previous) => previous + 1);
                setConfirmCommentDeleteId(null);
              }}
            >
              Next
            </button>
          </div>
        )}
      </div>

    </section>
  );
}

export default AdminDashboard;
