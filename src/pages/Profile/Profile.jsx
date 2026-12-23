import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { signOutCurrentSession } from "../../lib/signOutCurrentSession";
import { supabase } from "../../lib/supabaseClient";
import DeleteAccount from "./DeleteAccount";
import "./Profile.css";

// Profile photos live in their own public Storage bucket.
const AVATAR_BUCKET = "profile-avatars";
const MAX_AVATAR_SIZE = 2 * 1024 * 1024;
const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];

// Returns a Storage path only for images in the signed-in user's folder.
function getOwnedAvatarPath(url, userId) {
  if (!url || !userId) return null;
  try {
    const parsed = new URL(url);
    const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl("test.png");
    const base = new URL(data.publicUrl);
    const marker = `/storage/v1/object/public/${AVATAR_BUCKET}/`;
    if (parsed.origin !== base.origin || !parsed.pathname.includes(marker)) return null;
    const path = decodeURIComponent(parsed.pathname.split(marker)[1] || "");
    return path.startsWith(`${userId}/`) ? path : null;
  } catch {
    return null;
  }
}


// Decorative botanical artwork for the profile header
function ProfileLeaves({ side }) {
  return (
    <svg
      className={`profile-botanical profile-botanical-${side}`}
      viewBox="0 0 180 190"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M18 171C54 144 89 116 132 30"
        stroke="#849779"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path d="M40 155C14 153 8 133 14 114C31 117 44 131 40 155Z" fill="#697E65" />
      <path d="M57 140C32 133 29 108 39 91C55 99 65 118 57 140Z" fill="#849879" />
      <path d="M77 121C57 105 61 81 75 68C88 82 88 105 77 121Z" fill="#526D56" />
      <path d="M95 98C78 79 84 55 101 45C112 64 107 84 95 98Z" fill="#92A185" />
      <path d="M113 69C99 48 110 25 129 19C136 38 129 57 113 69Z" fill="#70896B" />
      <path d="M42 154C58 135 83 136 97 148C79 165 59 166 42 154Z" fill="#99A88B" />
      <path d="M68 133C86 111 109 115 120 128C105 144 84 146 68 133Z" fill="#607B61" />
      <path d="M91 106C112 89 133 96 141 112C124 123 104 121 91 106Z" fill="#A6B197" />
      <path d="M112 76C132 58 152 66 159 82C144 94 125 92 112 76Z" fill="#728B6D" />
      <path d="M22 170C56 149 94 111 132 30" stroke="#D9C79D" strokeWidth="1" opacity=".8" />
    </svg>
  );
}

function Profile() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [email, setEmail] = useState("");
  const [requests, setRequests] = useState([]);
  const [prayersGiven, setPrayersGiven] = useState(0);
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Profile settings
  const [displayNameInput, setDisplayNameInput] = useState("");
  const [bioInput, setBioInput] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  // Avatar selection, preview and publishing state
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [avatarMessage, setAvatarMessage] = useState("");
  const [avatarError, setAvatarError] = useState("");

  // Password and email verification
  const passwordDialogRef = useRef(null);
  const [verificationRequired, setVerificationRequired] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");

  // Request management
  const [savingRequestId, setSavingRequestId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingRequestId, setDeletingRequestId] = useState(null);

  // Saved requests
  const [savedRequests, setSavedRequests] = useState([]);
  const [savedLoading, setSavedLoading] = useState(true);
  const [savedError, setSavedError] = useState("");

  useEffect(() => {
    let active = true;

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
            .select("id, display_name, bio, created_at, avatar_url")
            .eq("id", user.id)
            .single(),

          // Owner-only RPC avoids reading prayer_requests.user_id in the browser.
          // The database determines ownership from the signed-in session.
          supabase.rpc("get_my_profile_requests"),

          supabase
            .from("prayer_interactions")
            .select("*", { count: "exact", head: true })
            .eq("user_id", user.id),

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
                categories (name)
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
          throw new Error(
            "Unable to load your profile information."
          );
        }

        setProfile(profileResult.data);
        setDisplayNameInput(
          profileResult.data.display_name ?? ""
        );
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
          setSavedError(
            "Unable to load your saved requests."
          );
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

  // Generates a temporary preview and frees it when the selection changes.
  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview("");
      return;
    }
    const previewUrl = URL.createObjectURL(avatarFile);
    setAvatarPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [avatarFile]);

  // Checks the selected image before allowing an upload.
  function handleAvatarSelection(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setAvatarMessage("");
    setAvatarError("");

    if (!AVATAR_TYPES.includes(file.type)) {
      setAvatarError("Please choose a JPG, PNG, or WebP picture.");
      setAvatarFile(null);
    } else if (file.size === 0 || file.size > MAX_AVATAR_SIZE) {
      setAvatarError("Your picture must be smaller than 2 MB and not empty.");
      setAvatarFile(null);
    } else {
      setAvatarFile(file);
    }
    // Allows selecting the same filename again after canceling.
    event.target.value = "";
  }

  // Uploads a new image, then updates the profile only after upload succeeds.
  async function handleAvatarUpload() {
    if (!avatarFile || savingAvatar) return;
    setSavingAvatar(true);
    setAvatarError("");
    setAvatarMessage("");
    let uploadedPath = null;
    let saved = false;

    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) throw new Error("Please sign in again.");
      const userId = authData.user.id;
      const extension = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
      }[avatarFile.type];
      const newPath = `${userId}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from(AVATAR_BUCKET)
        .upload(newPath, avatarFile, {
          contentType: avatarFile.type,
          upsert: false,
          cacheControl: "3600",
        });
      if (uploadError) throw uploadError;
      uploadedPath = newPath;

      const { data: publicData } = supabase.storage
        .from(AVATAR_BUCKET)
        .getPublicUrl(newPath);
      if (!publicData?.publicUrl) throw new Error("Unable to get picture URL.");

      const previousUrl = profile?.avatar_url || "";
      const { data, error: saveError } = await supabase
        .from("profiles")
        .update({ avatar_url: publicData.publicUrl })
        .eq("id", userId)
        .select("avatar_url")
        .maybeSingle();
      if (saveError || !data) throw saveError || new Error("Unable to save picture to profile.");

      saved = true;
      setProfile((current) => ({ ...current, avatar_url: data.avatar_url }));
      setAvatarFile(null);
      setAvatarMessage("Your profile picture was updated.");

      // Clean up the old file only after the new profile URL is saved.
      const oldPath = getOwnedAvatarPath(previousUrl, userId);
      if (oldPath && oldPath !== newPath) {
        const { error: cleanupError } = await supabase.storage
          .from(AVATAR_BUCKET)
          .remove([oldPath]);
        if (cleanupError) console.warn("Old avatar cleanup failed:", cleanupError);
      }
    } catch (err) {
      console.error("Avatar upload failed:", err);
      setAvatarError("Unable to update your picture. Please try again.");
    } finally {
      // Only clean up an upload this request confirmed it created.
      if (uploadedPath && !saved) {
        const { error: cleanupError } = await supabase.storage
          .from(AVATAR_BUCKET)
          .remove([uploadedPath]);
        if (cleanupError) console.warn("Avatar cleanup failed:", cleanupError);
      }
      setSavingAvatar(false);
    }
  }

  // Clears the profile image first, then deletes its old Storage object.
  async function handleAvatarRemoval() {
    if (savingAvatar || !profile?.avatar_url) return;
    setSavingAvatar(true);
    setAvatarError("");
    setAvatarMessage("");

    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) throw new Error("Please sign in again.");
      const userId = authData.user.id;
      const previousUrl = profile.avatar_url;
      const { data, error: saveError } = await supabase
        .from("profiles")
        .update({ avatar_url: null })
        .eq("id", userId)
        .select("avatar_url")
        .maybeSingle();
      if (saveError || !data) throw saveError || new Error("Unable to remove profile picture.");

      setProfile((current) => ({ ...current, avatar_url: null }));
      setAvatarFile(null);
      setAvatarMessage("Your picture was removed from your profile. Your initials will appear instead.");

      const oldPath = getOwnedAvatarPath(previousUrl, userId);
      if (oldPath) {
        const { data: removed, error: cleanupError } = await supabase.storage
          .from(AVATAR_BUCKET)
          .remove([oldPath]);
        if (cleanupError) console.warn("Avatar file cleanup failed:", cleanupError);
        if (cleanupError || !removed?.length) {
          setAvatarError("If account deletion is blocked, contact the site administrator to review the stored picture.");
        }
      }
    } catch (err) {
      console.error("Avatar removal failed:", err);
      setAvatarError("Unable to remove your picture. Please try again.");
    } finally {
      setSavingAvatar(false);
    }
  }

  // Mark an active prayer request as answered
  async function handleMarkAnswered(requestId) {
    if (
      savingRequestId !== null ||
      deletingRequestId !== null
    ) {
      return;
    }

    const selectedRequest = requests.find(
      (request) => request.id === requestId
    );

    if (
      !selectedRequest ||
      selectedRequest.status !== "active" ||
      new Date(selectedRequest.archive_at).getTime() <=
        Date.now()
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
        setActionError(
          "Please log in to manage your requests."
        );
        return;
      }

      const { data, error: updateError } =
        await supabase
          .from("prayer_requests")
          .update({ status: "answered" })
          .eq("id", requestId)
          // Existing UPDATE RLS verifies auth.uid() = user_id.
          // Do not filter on user_id, which will become a protected column.
          .eq("status", "active")
          .select("id, status, answered_at")
          .maybeSingle();

      if (updateError) {
        console.error(
          "Unable to update request:",
          updateError
        );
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
      setActionError(
        "Something went wrong. Please try again."
      );
    } finally {
      setSavingRequestId(null);
    }
  }

  // Start a request deletion
  function handleDeletePrompt(requestId) {
    if (
      savingRequestId !== null ||
      deletingRequestId !== null
    ) {
      return;
    }

    setConfirmDeleteId(requestId);
    setActionError("");
    setActionMessage("");
  }

  function handleCancelDelete() {
    if (deletingRequestId !== null) return;
    setConfirmDeleteId(null);
  }

  // Delete only the signed-in user's request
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
        setActionError(
          "Please log in to delete your request."
        );
        return;
      }

      const { data, error: deleteError } =
        await supabase
          .from("prayer_requests")
          .delete()
          .eq("id", requestId)
          // Existing DELETE RLS verifies auth.uid() = user_id.
          // Filtering by user_id here would require public column access.
          .select("id");

      if (deleteError) {
        console.error(
          "Unable to delete request:",
          deleteError
        );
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

      setRequests((previous) =>
        previous.filter(
          (request) => request.id !== requestId
        )
      );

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
      setActionError(
        "Something went wrong. Please try again."
      );
    } finally {
      setDeletingRequestId(null);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError("");

    const result = await signOutCurrentSession(supabase.auth);
    if (result === "failed") {
      setLogoutError("Unable to log out. Please try again.");
      setLoggingOut(false);
      return;
    }

    navigate("/login", {
      replace: true,
      state: result === "signed-out-with-warning" ? { logoutWarning: true } : null,
    });
  }

  // Save display name and biography
  async function handleProfileSave(event) {
    event.preventDefault();
    if (savingProfile) return;

    const displayName = displayNameInput.trim();
    const bio = bioInput.trim();

    setProfileError("");
    setProfileMessage("");

    if (
      displayName.length < 2 ||
      displayName.length > 50
    ) {
      setProfileError(
        "Display name must be 2 to 50 characters."
      );
      return;
    }

    if (bio.length > 500) {
      setProfileError(
        "Biography must be 500 characters or fewer."
      );
      return;
    }

    setSavingProfile(true);

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) {
        setProfileError(
          "Please log in to update your profile."
        );
        return;
      }

      const { data, error: updateError } =
        await supabase
          .from("profiles")
          .update({ display_name: displayName, bio })
          .eq("id", userData.user.id)
          .select("display_name, bio")
          .maybeSingle();

      if (updateError || !data) {
        console.error(
          "Unable to save profile:",
          updateError
        );
        setProfileError(
          "Unable to save your profile. Please try again."
        );
        return;
      }

      setProfile((previous) => ({
        ...previous,
        ...data,
      }));
      setDisplayNameInput(data.display_name);
      setBioInput(data.bio ?? "");
      setProfileMessage(
        "Your profile was updated successfully."
      );
    } catch (err) {
      console.error("Profile update error:", err);
      setProfileError(
        "Something went wrong. Please try again."
      );
    } finally {
      setSavingProfile(false);
    }
  }

  function resetPasswordDialog() {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setVerificationCode("");
    setCodeSent(false);
    setVerificationRequired(false);
    setPasswordError("");
    setPasswordMessage("");
  }

  function openPasswordDialog() {
    resetPasswordDialog();
    passwordDialogRef.current?.showModal();
  }

  function closePasswordDialog() {
    if (savingPassword || sendingCode) return;
    passwordDialogRef.current?.close();
  }

  // Send an email code for reauthentication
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

  // Change password using Supabase Auth
  async function handlePasswordChange(event) {
    event.preventDefault();
    if (savingPassword || sendingCode) return;

    setPasswordError("");
    setPasswordMessage("");

    if (!currentPassword) {
      setPasswordError(
        "Enter your current password."
      );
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
      setPasswordError(
        "Passwords do not match."
      );
      return;
    }

    if (verificationRequired && !verificationCode.trim()) {
      setPasswordError(
        "Enter the email verification code."
      );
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
          setVerificationRequired(true);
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
      setVerificationRequired(false);
      setPasswordMessage(
        "Your password was updated successfully."
      );
    } catch (err) {
      console.error(
        "Password update error:",
        err
      );
      setPasswordError(
        "Something went wrong. Please try again."
      );
    } finally {
      setSavingPassword(false);
    }
  }

  function formatDate(date) {
    if (!date) return "Not available";

    return new Date(date).toLocaleDateString(
      "en-US",
      {
        month: "long",
        day: "numeric",
        year: "numeric",
      }
    );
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
    (request) =>
      request.status === "answered" ||
      Boolean(request.answered_at)
  ).length;

  const archivedRequests = requests.filter(
    (request) =>
      request.status === "archived" ||
      new Date(request.archive_at).getTime() <=
        Date.now()
  );

  const currentRequests = requests.filter(
    (request) =>
      request.status !== "archived" &&
      new Date(request.archive_at).getTime() >
        Date.now()
  );

  const archivedCount = archivedRequests.length;

  if (loading) {
    return (
      <section className="profile-page">
        <p role="status">
          Loading your profile...
        </p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="profile-page">
        <p
          className="profile-error"
          role="alert"
        >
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
          {/* Redesigned botanical profile header */}
          <div className="profile-card profile-user-card">
            <div className="profile-hero-art">
              <span className="profile-hero-cross" aria-hidden="true">
                ✝
              </span>

              <span className="profile-hero-rays" aria-hidden="true">
                ✦
              </span>

              <ProfileLeaves side="left" />
              <ProfileLeaves side="right" />

              <div className="profile-avatar-frame">
                <div className="profile-avatar">
                  {profile?.avatar_url ? (
                    <img
                      src={profile.avatar_url}
                      alt={`${displayName}'s profile`}
                      className="profile-avatar-image"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span>{getInitials(displayName)}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="profile-user-details">
              <h2>{displayName}</h2>

              <div
                className="profile-hero-divider"
                aria-hidden="true"
              >
                <span />
                <svg
                  viewBox="0 0 28 22"
                  width="28"
                  height="22"
                  fill="none"
                >
                  <path
                    d="M3 19C9 12 14 9 24 3"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M9 14C2 14 2 8 3 5C9 6 12 10 9 14ZM15 10C12 4 17 1 22 1C23 6 20 10 15 10ZM16 11C23 8 26 12 27 15C22 18 18 16 16 11Z"
                    fill="currentColor"
                  />
                </svg>
                <span />
              </div>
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
              className={
                activeTab === "settings" ? "active" : ""
              }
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
            {/* Overview */}
            {activeTab === "overview" && (
              <>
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
                      You haven't submitted any current
                      prayer requests.
                    </p>
                  ) : (
                    currentRequests.slice(0, 3).map(
                      (request) => (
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
                      )
                    )
                  )}
                </div>
              </>
            )}

            {/* My Requests */}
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
                    You haven't created any current
                    prayer requests.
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

                        {confirmDeleteId === request.id && (
                          <div
                            className="profile-delete-confirmation"
                            role="alertdialog"
                            aria-modal="false"
                            aria-labelledby={`delete-title-${request.id}`}
                            aria-describedby={`delete-description-${request.id}`}
                          >
                            <h4 id={`delete-title-${request.id}`}>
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
                  <p
                    className="profile-muted"
                    role="status"
                  >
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
                      You haven't saved any prayer
                      requests yet.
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
                      const request =
                        saved.prayer_requests;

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

                {actionMessage && (
                  <p className="profile-action-success" role="status">
                    {actionMessage}
                  </p>
                )}

                {actionError && (
                  <p className="profile-action-error" role="alert">
                    {actionError}
                  </p>
                )}

                {archivedRequests.length === 0 ? (
                  <p className="profile-muted">
                    You don't have any archived prayer
                    requests yet. Requests move here
                    after 14 days.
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

                        {confirmDeleteId === request.id && (
                          <div
                            className="profile-delete-confirmation"
                            role="alertdialog"
                            aria-modal="false"
                            aria-labelledby={`archive-delete-title-${request.id}`}
                            aria-describedby={`archive-delete-description-${request.id}`}
                          >
                            <h4 id={`archive-delete-title-${request.id}`}>
                              Permanently delete this archived request?
                            </h4>

                            <p id={`archive-delete-description-${request.id}`}>
                              This cannot be undone. The request and its
                              related comments, prayers, and saved bookmarks
                              will be removed.
                            </p>

                            <p className="profile-delete-target">
                              {request.title}
                            </p>

                            <div className="profile-delete-confirm-actions">
                              <button
                                type="button"
                                className="profile-delete-cancel"
                                disabled={deletingRequestId !== null}
                                onClick={handleCancelDelete}
                              >
                                Cancel
                              </button>

                              <button
                                type="button"
                                className="profile-delete-confirm-button"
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
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Profile Settings */}
            {activeTab === "settings" && (
              <div className="profile-settings">
                {/* Profile picture management */}
                <div className="profile-card">
                  <h2 className="profile-section-title">Profile Picture</h2>
                  <p className="profile-muted">
                    Upload a public-facing picture for your profile, prayer requests,
                    and comments. Anonymous prayer requests will still show a heart.
                  </p>

                  <div className="profile-avatar-editor">
                    <div className="profile-avatar-editor-preview" aria-label="Selected profile picture preview">
                      {avatarPreview || profile?.avatar_url ? (
                        <img
                          src={avatarPreview || profile.avatar_url}
                          alt="Profile picture preview"
                        />
                      ) : (
                        <span>{getInitials(displayName)}</span>
                      )}
                    </div>

                    <div className="profile-avatar-editor-controls">
                      <label htmlFor="profile-avatar-upload">Choose a picture</label>
                      <input
                        id="profile-avatar-upload"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleAvatarSelection}
                        disabled={savingAvatar}
                      />
                      <small>JPG, PNG, or WebP. Maximum 2 MB.</small>
                      {avatarFile && (
                        <p className="profile-avatar-selected">Selected: {avatarFile.name} (not saved yet)</p>
                      )}
                      <div className="profile-avatar-editor-actions">
                        <button
                          type="button"
                          className="profile-settings-submit"
                          disabled={!avatarFile || savingAvatar}
                          onClick={handleAvatarUpload}
                        >
                          {savingAvatar ? "Saving..." : "Save Picture"}
                        </button>
                        {avatarFile && (
                          <button
                            type="button"
                            className="profile-avatar-secondary"
                            disabled={savingAvatar}
                            onClick={() => setAvatarFile(null)}
                          >
                            Cancel Selection
                          </button>
                        )}
                        {profile?.avatar_url && (
                          <button
                            type="button"
                            className="profile-avatar-remove"
                            disabled={savingAvatar}
                            onClick={handleAvatarRemoval}
                          >
                            Remove Current Picture
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                  {avatarError && <p className="profile-action-error" role="alert">{avatarError}</p>}
                  {avatarMessage && <p className="profile-action-success" role="status">{avatarMessage}</p>}
                </div>

                <div className="profile-card">
                  <h2 className="profile-section-title">
                    Edit Profile
                  </h2>

                  <p className="profile-muted">
                    Update how your name and biography
                    appear to the community.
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

                      <span>
                        {bioInput.length}/500 characters
                      </span>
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
                      {savingProfile
                        ? "Saving..."
                        : "Save Changes"}
                    </button>
                  </form>
                </div>

                <div className="profile-card">
                  <h2 className="profile-section-title">
                    Account Security
                  </h2>

                  <p className="profile-muted">
                    Change your account password.
                    Your email address will remain the same.
                  </p>

                  <button type="button" className="profile-settings-submit" onClick={openPasswordDialog}>
                    Change Password
                  </button>
                  <dialog ref={passwordDialogRef} className="profile-password-dialog"
                    aria-labelledby="profile-password-title" onClose={resetPasswordDialog}
                    onCancel={(event) => { if (savingPassword || sendingCode) event.preventDefault(); }}>
                    <h2 id="profile-password-title" className="profile-section-title">Change Password</h2>
                    <p className="profile-muted">Enter your current password and choose a new one.</p>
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
                        disabled={savingPassword || sendingCode}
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
                        disabled={savingPassword || sendingCode}
                      />

                      <span>
                        At least 8 characters, including
                        uppercase, lowercase, a number,
                        and a symbol.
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
                        disabled={savingPassword || sendingCode}
                      />
                    </div>

                    {verificationRequired && (
                    <div className="profile-settings-field">
                      <label htmlFor="profile-verification-code">
                        Email Verification Code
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
                        disabled={savingPassword || sendingCode}
                        placeholder="Enter code from email"
                      />

                      <span>
                        Send a code to your account email.
                      </span>

                      <button
                        type="button"
                        className="profile-settings-submit"
                        onClick={handleSendVerificationCode}
                        disabled={
                          sendingCode || savingPassword
                        }
                      >
                        {sendingCode
                          ? "Sending..."
                          : codeSent
                            ? "Resend Verification Code"
                            : "Send Verification Code"}
                      </button>
                    </div>

                    )}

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
                      disabled={
                        savingPassword || sendingCode
                      }
                    >
                      {savingPassword
                        ? "Updating..."
                        : "Change Password"}
                    </button>
                  </form>
                    <button type="button" className="profile-password-close" onClick={closePasswordDialog}
                      disabled={savingPassword || sendingCode}>Close</button>
                  </dialog>
                </div>

                <section className="profile-card" aria-labelledby="profile-session-title">
                  <h2 className="profile-section-title" id="profile-session-title">
                    Session
                  </h2>
                  <p className="profile-muted">Sign out on this device.</p>

                  <div className="profile-settings-form">
                    {logoutError && (
                      <p className="profile-action-error" role="alert">
                        {logoutError}
                      </p>
                    )}

                    <button
                      type="button"
                      className="profile-settings-submit"
                      disabled={loggingOut}
                      onClick={handleLogout}
                    >
                      {loggingOut ? "Logging out..." : "Logout"}
                    </button>
                  </div>
                </section>

                {profile?.id && <DeleteAccount accountId={profile.id} />}
              </div>
            )}
          </div>
        </div>

        {/* About You and Archive summary */}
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

