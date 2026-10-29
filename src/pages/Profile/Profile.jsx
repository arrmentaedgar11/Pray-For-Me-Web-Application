
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { supabase } from "../../lib/supabaseClient";
import "./Profile.css";

function Profile() {
  const [profile, setProfile] = useState(null);
  const [email, setEmail] = useState("");
  const [requests, setRequests] = useState([]);
  const [prayersGiven, setPrayersGiven] = useState(0);
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Tracks profile settings
  const [displayNameInput, setDisplayNameInput] = useState("");
  const [bioInput, setBioInput] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");

  // Tracks password changes
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");

  // Tracks request updates
  const [savingRequestId, setSavingRequestId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  // Tracks saved prayer requests
  const [savedRequests, setSavedRequests] = useState([]);
  const [savedLoading, setSavedLoading] = useState(true);
  const [savedError, setSavedError] = useState("");

  // Tracks request deletion
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingRequestId, setDeletingRequestId] = useState(null);

  useEffect(() => {
    let active = true;

    // Loads the signed-in user's profile and activity
    async function loadProfile() {
      setLoading(true);
      setError("");
      setSavedLoading(true);
      setSavedError("");

      try {
        const { data: userData, error: userError } =
          await supabase.auth.getUser();

        if (userError || !userData.user) {
          throw new Error("Unable to find your account.");
        }

        const user = userData.user;

        const [
          profileResult,
          requestsResult,
          prayersResult,
          savedResult,
        ] = await Promise.all([
          supabase
            .from("profiles")
            .select("display_name, bio, created_at")
            .eq("id", user.id)
            .single(),

          supabase
            .from("prayer_requests")
            .select(
              "id, title, details, visibility, status, prayed_count, created_at, archive_at, answered_at"
            )
            .eq("user_id", user.id)
            .order("created_at", { ascending: false }),

          supabase
            .from("prayer_interactions")
            .select("*", { count: "exact", head: true })
            .eq("user_id", user.id),

          // Loads requests saved by this user
          supabase
            .from("saved_requests")
            .select(`
              id,
              request_id,
              created_at,
              prayer_requests (
                id,
                title,
                details,
                visibility,
                status,
                prayed_count,
                created_at,
                categories (
                  name
                )
              )
            `)
            .eq("user_id", user.id)
            .order("created_at", { ascending: false }),
        ]);

        if (!active) return;

        if (
          profileResult.error ||
          requestsResult.error ||
          prayersResult.error
        ) {
          throw new Error("Unable to load your profile information.");
        }

        setProfile(profileResult.data);
        setDisplayNameInput(profileResult.data.display_name ?? "");
        setBioInput(profileResult.data.bio ?? "");
        setEmail(user.email ?? "");
        setRequests(requestsResult.data ?? []);
        setPrayersGiven(prayersResult.count ?? 0);

        if (savedResult.error) {
          console.error(
            "Unable to load saved requests:",
            savedResult.error
          );
          setSavedRequests([]);
          setSavedError("Unable to load your saved requests.");
        } else {
          setSavedRequests(
            (savedResult.data ?? []).filter(
              (saved) => saved.prayer_requests
            )
          );
        }
      } catch (err) {
        if (!active) return;

        console.error("Unable to load profile:", err);
        setError(err.message || "Something went wrong.");
      } finally {
        if (active) {
          setLoading(false);
          setSavedLoading(false);
        }
      }
    }

    loadProfile();

    return () => {
      active = false;
    };
  }, []);

  // Marks an active request as answered
  async function handleMarkAnswered(requestId) {
    if (savingRequestId !== null || deletingRequestId !== null) {
      return;
    }

    const selectedRequest = requests.find(
      (request) => request.id === requestId
    );

    if (
      !selectedRequest ||
      selectedRequest.status !== "active" ||
      new Date(selectedRequest.archive_at).getTime() <= Date.now()
    ) {
      return;
    }

    setSavingRequestId(requestId);
    setActionError("");
    setActionMessage("");

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) {
        setActionError("Please log in to manage your requests.");
        return;
      }

      const { data, error: updateError } = await supabase
        .from("prayer_requests")
        .update({ status: "answered" })
        .eq("id", requestId)
        .eq("user_id", userData.user.id)
        .eq("status", "active")
        .select("id, status, answered_at")
        .maybeSingle();

      if (updateError) {
        console.error("Unable to update request:", updateError);
        setActionError(
          "Unable to update the request. Please try again."
        );
        return;
      }

      if (
        !data ||
        data.status !== "answered" ||
        !data.answered_at
      ) {
        setActionError(
          "The request could not be marked as answered."
        );
        return;
      }

      // Updates the list without a refresh
      setRequests((previous) =>
        previous.map((request) =>
          request.id === requestId
            ? {
                ...request,
                status: data.status,
                answered_at: data.answered_at,
              }
            : request
        )
      );

      // Updates saved copies of the same request
      setSavedRequests((previous) =>
        previous.map((saved) =>
          saved.prayer_requests?.id === requestId
            ? {
                ...saved,
                prayer_requests: {
                  ...saved.prayer_requests,
                  status: data.status,
                },
              }
            : saved
        )
      );

      setActionMessage(
        "Your prayer request was marked as answered."
      );
    } catch (err) {
      console.error("Request update error:", err);
      setActionError("Something went wrong. Please try again.");
    } finally {
      setSavingRequestId(null);
    }
  }

  // Opens the delete confirmation
  function handleDeletePrompt(requestId) {
    if (savingRequestId !== null || deletingRequestId !== null) {
      return;
    }

    setConfirmDeleteId(requestId);
    setActionError("");
    setActionMessage("");
  }

  // Cancels the delete confirmation
  function handleCancelDelete() {
    if (deletingRequestId !== null) return;
    setConfirmDeleteId(null);
  }

  // Permanently deletes an owned request
  async function handleDeleteRequest(requestId) {
    if (
      confirmDeleteId !== requestId ||
      deletingRequestId !== null ||
      savingRequestId !== null
    ) {
      return;
    }

    const selectedRequest = requests.find(
      (request) => request.id === requestId
    );

    if (!selectedRequest) return;

    setDeletingRequestId(requestId);
    setActionError("");
    setActionMessage("");

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) {
        setActionError("Please log in to delete your request.");
        return;
      }

      const { data, error: deleteError } = await supabase
        .from("prayer_requests")
        .delete()
        .eq("id", requestId)
        .eq("user_id", userData.user.id)
        .select("id");

      if (deleteError) {
        console.error("Unable to delete request:", deleteError);
        setActionError(
          "Unable to delete this request. Please try again."
        );
        return;
      }

      if (data?.length !== 1) {
        setActionError(
          "The request could not be deleted. Please refresh and try again."
        );
        return;
      }

      // Removes the deleted request from the profile
      setRequests((previous) =>
        previous.filter((request) => request.id !== requestId)
      );

      // Database cascade removes bookmarks for deleted requests
      setSavedRequests((previous) =>
        previous.filter(
          (saved) => saved.request_id !== requestId
        )
      );

      setConfirmDeleteId(null);
      setActionMessage(
        `"${selectedRequest.title}" was permanently deleted.`
      );
    } catch (err) {
      console.error("Request deletion error:", err);
      setActionError("Something went wrong. Please try again.");
    } finally {
      setDeletingRequestId(null);
    }
  }

  // Saves the user's display name and biography
  async function handleProfileSave(event) {
    event.preventDefault();
    if (savingProfile) return;

    const displayName = displayNameInput.trim();
    const bio = bioInput.trim();

    setProfileError("");
    setProfileMessage("");

    if (displayName.length < 2 || displayName.length > 50) {
      setProfileError("Display name must be 2 to 50 characters.");
      return;
    }

    if (bio.length > 500) {
      setProfileError("Biography must be 500 characters or fewer.");
      return;
    }

    setSavingProfile(true);

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) {
        setProfileError("Please log in to update your profile.");
        return;
      }

      const { data, error: updateError } = await supabase
        .from("profiles")
        .update({ display_name: displayName, bio })
        .eq("id", userData.user.id)
        .select("display_name, bio")
        .maybeSingle();

      if (updateError || !data) {
        console.error("Unable to save profile:", updateError);
        setProfileError(
          "Unable to save your profile. Please try again."
        );
        return;
      }

      setProfile((previous) => ({ ...previous, ...data }));
      setDisplayNameInput(data.display_name);
      setBioInput(data.bio ?? "");
      setProfileMessage("Your profile was updated successfully.");
    } catch (err) {
      console.error("Profile update error:", err);
      setProfileError("Something went wrong. Please try again.");
    } finally {
      setSavingProfile(false);
    }
  }

  // Sends a verification code for older sessions
  async function handleSendVerificationCode() {
    if (sendingCode || savingPassword) return;

    setSendingCode(true);
    setPasswordError("");
    setPasswordMessage("");

    try {
      const { error: authError } =
        await supabase.auth.reauthenticate();

      if (authError) {
        setPasswordError(
          "Unable to send a verification code. Please try again."
        );
        return;
      }

      setCodeSent(true);
      setPasswordMessage(
        "A verification code was sent to your account email."
      );
    } catch (err) {
      console.error("Reauthentication error:", err);
      setPasswordError(
        "Something went wrong. Please try again."
      );
    } finally {
      setSendingCode(false);
    }
  }

  // Updates the password through Supabase Auth
  async function handlePasswordChange(event) {
    event.preventDefault();
    if (savingPassword || sendingCode) return;

    setPasswordError("");
    setPasswordMessage("");

    if (!currentPassword) {
      setPasswordError("Enter your current password.");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError(
        "Your new password must be at least 8 characters."
      );
      return;
    }

    if (
      !/[a-z]/.test(newPassword) ||
      !/[A-Z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword) ||
      !/[^A-Za-z0-9]/.test(newPassword)
    ) {
      setPasswordError(
        "Use uppercase and lowercase letters, a number, and a symbol."
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }

    if (codeSent && !verificationCode.trim()) {
      setPasswordError("Enter the email verification code.");
      return;
    }

    setSavingPassword(true);

    try {
      const { error: updateError } =
        await supabase.auth.updateUser({
          current_password: currentPassword,
          password: newPassword,
          ...(verificationCode.trim()
            ? { nonce: verificationCode.trim() }
            : {}),
        });

      if (updateError) {
        if (
          /reauth|nonce|recently logged|verification/i.test(
            updateError.message
          )
        ) {
          setPasswordError(
            "Your session needs verification. Select Send Verification Code, then enter the code from your email."
          );
        } else {
          setPasswordError(
            updateError.message ||
              "Unable to change password. Please try again."
          );
        }
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setVerificationCode("");
      setCodeSent(false);
      setPasswordMessage("Your password was updated successfully.");
    } catch (err) {
      console.error("Password update error:", err);
      setPasswordError("Something went wrong. Please try again.");
    } finally {
      setSavingPassword(false);
    }
  }

  // Formats dates on the profile
  function formatDate(date) {
    if (!date) return "Not available";

    return new Date(date).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }

  function getInitials(name) {
    if (!name?.trim()) return "U";

    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("");
  }

  const displayName =
    profile?.display_name || "Community Member";

  const answeredCount = requests.filter(
    (request) => request.status === "answered"
  ).length;

  const archivedRequests = requests.filter(
    (request) => request.status === "archived"
  );

  const currentRequests = requests.filter(
    (request) => request.status !== "archived"
  );

  const archivedCount = archivedRequests.length;

  if (loading) {
    return (
      <section className="profile-page">
        <p role="status">Loading your profile...</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="profile-page">
        <p className="profile-error" role="alert">
          {error}
        </p>
      </section>
    );
  }

  return (
    <section className="profile-page">
      <div className="profile-heading">
        <h1>Profile</h1>
        <p>
          View and manage your profile and prayer activity.
        </p>
      </div>

      <div className="profile-layout">
        <div className="profile-main">
          {/* User information */}
          <div className="profile-card profile-user-card">
            <div className="profile-avatar">
              {getInitials(displayName)}
            </div>

            <div className="profile-user-details">
              <h2>{displayName}</h2>
              <p>
                {profile?.bio ||
                  "Faithfully praying together."}
              </p>
              <span>{email}</span>
              <span>
                Member since {formatDate(profile?.created_at)}
              </span>
            </div>
          </div>

          {/* Profile navigation */}
          <div
            className="profile-tabs"
            role="tablist"
            aria-label="Profile sections"
          >
            <button
              type="button"
              role="tab"
              id="profile-tab-overview"
              aria-selected={activeTab === "overview"}
              aria-controls="profile-panel"
              className={
                activeTab === "overview" ? "active" : ""
              }
              onClick={() => setActiveTab("overview")}
            >
              Overview
            </button>

            <button
              type="button"
              role="tab"
              id="profile-tab-requests"
              aria-selected={activeTab === "requests"}
              aria-controls="profile-panel"
              className={
                activeTab === "requests" ? "active" : ""
              }
              onClick={() => setActiveTab("requests")}
            >
              My Requests
            </button>

            <button
              type="button"
              role="tab"
              id="profile-tab-saved"
              aria-selected={activeTab === "saved"}
              aria-controls="profile-panel"
              className={
                activeTab === "saved" ? "active" : ""
              }
              onClick={() => setActiveTab("saved")}
            >
              Saved Requests
            </button>

            <button
              type="button"
              role="tab"
              id="profile-tab-archived"
              aria-selected={activeTab === "archived"}
              aria-controls="profile-panel"
              className={
                activeTab === "archived" ? "active" : ""
              }
              onClick={() => setActiveTab("archived")}
            >
              Archived Requests
            </button>

            <button
              type="button"
              role="tab"
              id="profile-tab-settings"
              aria-selected={activeTab === "settings"}
              aria-controls="profile-panel"
              className={activeTab === "settings" ? "active" : ""}
              onClick={() => setActiveTab("settings")}
            >
              Settings
            </button>
          </div>

          <div
            id="profile-panel"
            role="tabpanel"
            aria-labelledby={`profile-tab-${activeTab}`}
          >
            {activeTab === "overview" && (
              <>
                {/* Real prayer statistics */}
                <div className="profile-card">
                  <h2 className="profile-section-title">
                    My Prayer Summary
                  </h2>

                  <div className="profile-stats">
                    <div className="profile-stat">
                      <span className="profile-stat-icon">
                        🙏
                      </span>
                      <strong>{requests.length}</strong>
                      <span>Requests Created</span>
                    </div>

                    <div className="profile-stat">
                      <span className="profile-stat-icon">
                        ♡
                      </span>
                      <strong>{prayersGiven}</strong>
                      <span>Prayers Offered</span>
                    </div>

                    <div className="profile-stat">
                      <span className="profile-stat-icon">
                        ✓
                      </span>
                      <strong>{answeredCount}</strong>
                      <span>Answered Prayers</span>
                    </div>

                    <div className="profile-stat">
                      <span className="profile-stat-icon">
                        ♧
                      </span>
                      <strong>
                        {savedLoading
                          ? "..."
                          : savedError
                            ? "—"
                            : savedRequests.length}
                      </strong>
                      <span>Saved Requests</span>
                    </div>
                  </div>
                </div>

                <div className="profile-card profile-recent">
                  <div className="profile-section-heading">
                    <h2 className="profile-section-title">
                      My Recent Requests
                    </h2>

                    <button
                      type="button"
                      onClick={() => setActiveTab("requests")}
                    >
                      View all
                    </button>
                  </div>

                  {currentRequests.length === 0 ? (
                    <p className="profile-muted">
                      You haven't submitted any prayer requests yet.
                    </p>
                  ) : (
                    currentRequests
                      .slice(0, 3)
                      .map((request) => (
                        <Link
                          key={request.id}
                          to={`/requests/${request.id}`}
                          className="profile-recent-item"
                        >
                          <span>{request.title}</span>
                          <span>
                            {formatDate(request.created_at)}
                          </span>
                        </Link>
                      ))
                  )}
                </div>
              </>
            )}

            {activeTab === "requests" && (
              <div className="profile-card">
                <div className="profile-section-heading">
                  <div>
                    <h2 className="profile-section-title">
                      My Requests
                    </h2>
                    <p className="profile-muted">
                      View and manage the prayer requests
                      you've shared.
                    </p>
                  </div>

                  <Link
                    to="/add-request"
                    className="profile-add-link"
                  >
                    + Add Request
                  </Link>
                </div>

                {/* Request action feedback */}
                {actionMessage && (
                  <p
                    className="profile-action-success"
                    role="status"
                  >
                    {actionMessage}
                  </p>
                )}

                {actionError && (
                  <p
                    className="profile-action-error"
                    role="alert"
                  >
                    {actionError}
                  </p>
                )}

                {currentRequests.length === 0 ? (
                  <p className="profile-muted">
                    You haven't created any prayer requests yet.
                  </p>
                ) : (
                  <div className="profile-requests-list">
                    {currentRequests.map((request) => (
                      <div key={request.id}>
                        <div className="profile-request-item">
                          <div className="profile-request-information">
                            <div className="profile-request-heading">
                              <h3>{request.title}</h3>

                              <span
                                className={`profile-status profile-status-${request.status}`}
                              >
                                {request.status}
                              </span>
                            </div>

                            <p>{request.details}</p>

                            <div className="profile-request-meta">
                              <span>
                                {formatDate(request.created_at)}
                              </span>

                              <span>
                                {request.visibility === "private"
                                  ? "Private"
                                  : "Public"}
                              </span>

                              <span>
                                🙏 {request.prayed_count ?? 0} prayers
                              </span>
                            </div>
                          </div>

                          {/* Request management actions */}
                          <div className="profile-request-actions">
                            <Link
                              to={`/requests/${request.id}`}
                              className="profile-view-link"
                            >
                              View Request
                            </Link>

                            <Link
                              to={`/requests/${request.id}/edit`}
                              className="profile-edit-link"
                            >
                              Edit Request
                            </Link>

                            {request.status === "active" &&
                              new Date(request.archive_at).getTime() >
                                Date.now() && (
                                <button
                                  type="button"
                                  className="profile-answer-button"
                                  disabled={
                                    savingRequestId !== null ||
                                    deletingRequestId !== null
                                  }
                                  onClick={() =>
                                    handleMarkAnswered(request.id)
                                  }
                                >
                                  {savingRequestId === request.id
                                    ? "Saving..."
                                    : "Mark as Answered"}
                                </button>
                              )}

                            <button
                              type="button"
                              className="profile-delete-button"
                              disabled={
                                savingRequestId !== null ||
                                deletingRequestId !== null
                              }
                              onClick={() =>
                                handleDeletePrompt(request.id)
                              }
                            >
                              Delete Request
                            </button>
                          </div>
                        </div>

                        {/* Explicit deletion confirmation */}
                        {confirmDeleteId === request.id && (
                          <div
                            className="profile-delete-confirmation"
                            role="alertdialog"
                            aria-modal="false"
                            aria-labelledby={`delete-title-${request.id}`}
                            aria-describedby={`delete-description-${request.id}`}
                          >
                            <h4
                              id={`delete-title-${request.id}`}
                            >
                              Delete this prayer request?
                            </h4>

                            <p
                              id={`delete-description-${request.id}`}
                            >
                              This action is permanent.
                              Deleting this request also
                              removes its comments, prayer
                              interactions, and saved
                              bookmarks.
                            </p>

                            <p className="profile-delete-target">
                              {request.title}
                            </p>

                            <div className="profile-delete-confirm-actions">
                              <button
                                type="button"
                                className="profile-delete-cancel"
                                disabled={
                                  deletingRequestId !== null
                                }
                                onClick={handleCancelDelete}
                              >
                                Cancel
                              </button>

                              <button
                                type="button"
                                className="profile-delete-confirm-button"
                                disabled={
                                  deletingRequestId !== null
                                }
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
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Saved Requests */}
            {activeTab === "saved" && (
              <div className="profile-card">
                <div className="profile-section-heading">
                  <div>
                    <h2 className="profile-section-title">
                      Saved Requests
                    </h2>

                    <p className="profile-muted">
                      Prayer requests you've saved to revisit.
                    </p>
                  </div>
                </div>

                {savedLoading ? (
                  <p className="profile-muted" role="status">
                    Loading saved requests...
                  </p>
                ) : savedError ? (
                  <p
                    className="profile-action-error"
                    role="alert"
                  >
                    {savedError}
                  </p>
                ) : savedRequests.length === 0 ? (
                  <div className="profile-saved-empty">
                    <p className="profile-muted">
                      You haven't saved any prayer requests yet.
                    </p>

                    <Link
                      to="/requests"
                      className="profile-add-link"
                    >
                      Browse Prayer Requests
                    </Link>
                  </div>
                ) : (
                  <div className="profile-requests-list">
                    {savedRequests.map((saved) => {
                      const request = saved.prayer_requests;

                      return (
                        <div
                          className="profile-request-item"
                          key={saved.id}
                        >
                          <div className="profile-request-information">
                            <div className="profile-request-heading">
                              <h3>{request.title}</h3>

                              <span
                                className={`profile-status profile-status-${request.status}`}
                              >
                                {request.status}
                              </span>
                            </div>

                            <p>{request.details}</p>

                            <div className="profile-request-meta">
                              <span>
                                {request.categories?.name || "Other"}
                              </span>

                              <span>
                                {request.visibility === "private"
                                  ? "Private"
                                  : "Public"}
                              </span>

                              <span>
                                🙏 {request.prayed_count ?? 0} prayers
                              </span>

                              <span>
                                Saved {formatDate(saved.created_at)}
                              </span>
                            </div>
                          </div>

                          <div className="profile-request-actions">
                            <Link
                              to={`/requests/${request.id}`}
                              className="profile-view-link"
                            >
                              View Request
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Archived Requests */}
            {activeTab === "archived" && (
              <div className="profile-card">
                <div className="profile-section-heading">
                  <div>
                    <h2 className="profile-section-title">
                      Archived Requests
                    </h2>
                    <p className="profile-muted">
                      Your past prayer requests are kept here
                      for reflection. Archived requests cannot
                      receive new prayers or comments.
                    </p>
                  </div>
                </div>

                {archivedRequests.length === 0 ? (
                  <p className="profile-muted">
                    You don't have any archived prayer requests
                    yet. Requests move here after 14 days.
                  </p>
                ) : (
                  <div className="profile-requests-list">
                    {archivedRequests.map((request) => (
                      <article
                        className="profile-request-item"
                        key={request.id}
                      >
                        <div className="profile-request-information">
                          <div className="profile-request-heading">
                            <h3>{request.title}</h3>

                            <span className="profile-status profile-status-archived">
                              Archived
                            </span>
                          </div>

                          <p>{request.details}</p>

                          <div className="profile-request-meta">
                            <span>
                              Posted {formatDate(request.created_at)}
                            </span>

                            <span>
                              {request.visibility === "private"
                                ? "Private"
                                : "Public"}
                            </span>

                            <span>
                              🙏 {request.prayed_count ?? 0} prayers
                            </span>

                            {request.answered_at && (
                              <span>
                                Answered {formatDate(request.answered_at)}
                              </span>
                            )}

                            <span>
                              Expired {formatDate(request.archive_at)}
                            </span>
                          </div>
                        </div>

                        <div className="profile-request-actions">
                          <Link
                            to={`/requests/${request.id}`}
                            className="profile-view-link"
                          >
                            View Archive
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Profile settings */}
            {activeTab === "settings" && (
              <div className="profile-settings">
                <div className="profile-card">
                  <h2 className="profile-section-title">
                    Edit Profile
                  </h2>

                  <p className="profile-muted">
                    Update how your name and biography appear to the community.
                  </p>

                  <form
                    className="profile-settings-form"
                    onSubmit={handleProfileSave}
                  >
                    <div className="profile-settings-field">
                      <label htmlFor="profile-display-name">
                        Display Name
                      </label>
                      <input
                        id="profile-display-name"
                        type="text"
                        autoComplete="nickname"
                        minLength={2}
                        maxLength={50}
                        required
                        value={displayNameInput}
                        onChange={(event) =>
                          setDisplayNameInput(event.target.value)
                        }
                        disabled={savingProfile}
                      />
                      <span>2–50 characters</span>
                    </div>

                    <div className="profile-settings-field">
                      <label htmlFor="profile-bio">
                        Biography
                      </label>
                      <textarea
                        id="profile-bio"
                        rows={4}
                        maxLength={500}
                        value={bioInput}
                        onChange={(event) =>
                          setBioInput(event.target.value)
                        }
                        disabled={savingProfile}
                        placeholder="Tell the community a little about yourself..."
                      />
                      <span>{bioInput.length}/500 characters</span>
                    </div>

                    {profileError && (
                      <p
                        className="profile-action-error"
                        role="alert"
                      >
                        {profileError}
                      </p>
                    )}

                    {profileMessage && (
                      <p
                        className="profile-action-success"
                        role="status"
                      >
                        {profileMessage}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="profile-settings-submit"
                      disabled={savingProfile}
                    >
                      {savingProfile ? "Saving..." : "Save Changes"}
                    </button>
                  </form>
                </div>

                <div className="profile-card">
                  <h2 className="profile-section-title">
                    Account Security
                  </h2>

                  <p className="profile-muted">
                    Change your account password. Your email
                    address will remain the same.
                  </p>

                  <form
                    className="profile-settings-form"
                    onSubmit={handlePasswordChange}
                  >
                    <div className="profile-settings-field">
                      <label htmlFor="profile-current-password">
                        Current Password
                      </label>
                      <input
                        id="profile-current-password"
                        type="password"
                        autoComplete="current-password"
                        required
                        value={currentPassword}
                        onChange={(event) =>
                          setCurrentPassword(event.target.value)
                        }
                        disabled={savingPassword}
                      />
                    </div>

                    <div className="profile-settings-field">
                      <label htmlFor="profile-new-password">
                        New Password
                      </label>
                      <input
                        id="profile-new-password"
                        type="password"
                        autoComplete="new-password"
                        minLength={8}
                        required
                        value={newPassword}
                        onChange={(event) =>
                          setNewPassword(event.target.value)
                        }
                        disabled={savingPassword}
                      />
                      <span>
                        At least 8 characters, including uppercase,
                        lowercase, a number, and a symbol.
                      </span>
                    </div>

                    <div className="profile-settings-field">
                      <label htmlFor="profile-confirm-password">
                        Confirm New Password
                      </label>
                      <input
                        id="profile-confirm-password"
                        type="password"
                        autoComplete="new-password"
                        minLength={8}
                        required
                        value={confirmPassword}
                        onChange={(event) =>
                          setConfirmPassword(event.target.value)
                        }
                        disabled={savingPassword}
                      />
                    </div>

                    <div className="profile-settings-field">
                      <label htmlFor="profile-verification-code">
                        Email Verification Code (if required)
                      </label>
                      <input
                        id="profile-verification-code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        value={verificationCode}
                        onChange={(event) =>
                          setVerificationCode(event.target.value)
                        }
                        disabled={savingPassword}
                        placeholder="Enter code from email"
                      />
                      <span>
                        Recently signed-in users may not need a code.
                      </span>
                      <button
                        type="button"
                        className="profile-settings-submit"
                        onClick={handleSendVerificationCode}
                        disabled={sendingCode || savingPassword}
                      >
                        {sendingCode
                          ? "Sending..."
                          : codeSent
                            ? "Resend Verification Code"
                            : "Send Verification Code"}
                      </button>
                    </div>

                    {passwordError && (
                      <p
                        className="profile-action-error"
                        role="alert"
                      >
                        {passwordError}
                      </p>
                    )}

                    {passwordMessage && (
                      <p
                        className="profile-action-success"
                        role="status"
                      >
                        {passwordMessage}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="profile-settings-submit"
                      disabled={savingPassword || sendingCode}
                    >
                      {savingPassword
                        ? "Updating..."
                        : "Change Password"}
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right sidebar */}
        <aside className="profile-sidebar">
          <div className="profile-card">
            <h2 className="profile-section-title">
              About You
            </h2>

            <div className="profile-about-item">
              <strong>Display Name</strong>
              <span>{displayName}</span>
            </div>

            <div className="profile-about-item">
              <strong>Email</strong>
              <span>{email}</span>
            </div>

            <div className="profile-about-item">
              <strong>Member Since</strong>
              <span>
                {formatDate(profile?.created_at)}
              </span>
            </div>

            <div className="profile-about-item">
              <strong>Bio</strong>
              <span>
                {profile?.bio || "No bio added yet."}
              </span>
            </div>
          </div>

          <div className="profile-card profile-archive-card">
            <h2 className="profile-section-title">
              Archived Requests
            </h2>

            <strong>{archivedCount}</strong>

            <p className="profile-muted">
              Your past requests are available to revisit.
            </p>

            <button
              type="button"
              className="profile-archive-open"
              onClick={() => setActiveTab("archived")}
            >
              View Archived Requests →
            </button>
          </div>
        </aside>
      </div>
    </section>
  );
}

export default Profile;

