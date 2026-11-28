
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { supabase } from "../../lib/supabaseClient";

import HomepageCards from "../../components/dashboard/HomepageCards.jsx";

import prayersOfferedIcon from "../../assets/images/logos/prayers_offered.png";
import requestsCreatedIcon from "../../assets/images/logos/requests_created.png";
import prayersReceivedIcon from "../../assets/images/logos/prayers_received.png";
import streakFlameIcon from "../../assets/images/logos/Streak_Flame.png";

import "./Home.css";

const DAY_MS = 24 * 60 * 60 * 1000;
const MEDIA_BUCKET = "featured-media";

// Default featured content if Supabase cannot load it
const defaultFeatured = {
  section_heading: "Featured Encouragement",
  label: "WELCOME",
  title: "A Special Welcome to Our Pray 4 Me Community",
  description:
    "We're glad you're here. Whether you're seeking prayer or offering encouragement, this is a place to find hope, share life's moments, and walk together in faith.",
  button_text: "Explore Prayer Requests",
  button_path: "/requests",
  media_type: "illustration",
  video_url: "",
  image_path: "",
};

// Default homepage scripture
const defaultDashboardScripture = {
  text: "The prayer of a righteous person is powerful and effective.",
  reference: "James 5:16",
};

// Extracts an ID from a supported YouTube link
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
    const parts = url.pathname.split("/").filter(Boolean);

    let id = null;

    if (["youtu.be", "www.youtu.be"].includes(host)) {
      id = parts[0];
    } else if (
      [
        "youtube.com",
        "www.youtube.com",
        "m.youtube.com",
        "www.youtube-nocookie.com",
        "youtube-nocookie.com",
      ].includes(host)
    ) {
      id =
        parts[0] === "watch"
          ? url.searchParams.get("v")
          : ["embed", "shorts", "live"].includes(parts[0])
            ? parts[1]
            : null;
    }

    return /^[a-zA-Z0-9_-]{11}$/.test(id || "")
      ? id
      : null;
  } catch {
    return null;
  }
}

// Builds a safe YouTube player URL
function getYouTubeEmbedUrl(value) {
  const id = getYouTubeId(value);

  return id
    ? `https://www.youtube-nocookie.com/embed/${id}`
    : null;
}

// Gets the featured image from Supabase Storage
function getFeaturedImageUrl(path) {
  if (
    typeof path !== "string" ||
    !path.trim()
  ) {
    return "";
  }

  const { data } = supabase.storage
    .from(MEDIA_BUCKET)
    .getPublicUrl(path);

  return data?.publicUrl || "";
}

// Shows when a notification happened
function formatRelativeDate(value) {
  const difference = Math.max(
    0,
    Date.now() - new Date(value).getTime()
  );

  const minutes = Math.floor(difference / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;

  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

// Converts a date into a short local date key
function dateKey(date) {
  const year = date.getFullYear();

  const month = String(
    date.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    date.getDate()
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// Creates the seven days shown on the chart
function getLastSevenDays() {
  const today = new Date();

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - (6 - index)
    );

    return {
      key: dateKey(date),
      label: date.toLocaleDateString("en-US", {
        weekday: "short",
      }),
      count: 0,
    };
  });
}

// Counts consecutive days of prayer activity
function calculateStreak(interactions) {
  const days = new Set(
    interactions.map((item) =>
      dateKey(new Date(item.created_at))
    )
  );

  const today = new Date();

  let cursor = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  if (!days.has(dateKey(cursor))) {
    cursor = new Date(
      cursor.getTime() - DAY_MS
    );
  }

  let streak = 0;

  while (days.has(dateKey(cursor))) {
    streak++;

    cursor = new Date(
      cursor.getTime() - DAY_MS
    );
  }

  return streak;
}

// Shortens comments in recent activity
function shortenText(value, maxLength = 140) {
  const text = (value ?? "")
    .replace(/\s+/g, " ")
    .trim();

  if (text.length <= maxLength) {
    return text;
  }

  return `${text.slice(0, maxLength - 3).trimEnd()}...`;
}

// Displays the prayer or comment activity icon
function ActivityIcon({ type }) {
  if (type === "comment") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5 8 8 0 0 1-3-.6L4 20l1.6-5.1A7.5 7.5 0 1 1 20 11.5Z" />
        <path d="M9 11.5h.01M12 11.5h.01M15 11.5h.01" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="9" cy="8" r="3" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M3 20v-2a6 6 0 0 1 12 0v2" />
      <path d="M16 15a4.5 4.5 0 0 1 5 4.5V20" />
    </svg>
  );
}

// Displays the user's homepage dashboard
function Home() {
  const navigate = useNavigate();

  // Stores profile and loading information
  const [displayName, setDisplayName] = useState("Friend");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Stores notifications and comment previews
  const [notifications, setNotifications] = useState([]);
  const [commentPreviews, setCommentPreviews] = useState({});
  const [notificationError, setNotificationError] =
    useState("");
  const [openingNotificationId, setOpeningNotificationId] =
    useState(null);

  // Stores prayer statistics
  const [prayersOffered, setPrayersOffered] = useState(0);
  const [prayersReceived, setPrayersReceived] = useState(0);
  const [requestsCreated, setRequestsCreated] = useState(0);

  // Stores weekly statistics
  const [weeklyPrayers, setWeeklyPrayers] = useState([]);
  const [weeklyComments, setWeeklyComments] = useState(0);
  const [weeklyRequests, setWeeklyRequests] = useState(0);
  const [streak, setStreak] = useState(0);

  // Stores content published through Content Manager
  const [featured, setFeatured] = useState(defaultFeatured);

  const [dashboardScripture, setDashboardScripture] =
    useState(defaultDashboardScripture);

  // Loads the existing featured content and scripture
  useEffect(() => {
    let active = true;

    async function loadSiteContent() {
      try {
        const { data, error: contentError } =
          await supabase
            .from("site_content")
            .select("content_key, content")
            .in("content_key", [
              "featured_encouragement",
              "dashboard_scripture",
            ]);

        if (!active) return;

        if (contentError) {
          console.error(
            "Unable to load homepage content:",
            contentError
          );
          return;
        }

        for (const item of data ?? []) {
          if (
            item.content_key === "featured_encouragement"
          ) {
            setFeatured({
              ...defaultFeatured,
              ...item.content,
            });
          }

          if (
            item.content_key === "dashboard_scripture"
          ) {
            setDashboardScripture({
              ...defaultDashboardScripture,
              ...item.content,
            });
          }
        }
      } catch (err) {
        if (active) {
          console.error(
            "Homepage content error:",
            err
          );
        }
      }
    }

    loadSiteContent();

    return () => {
      active = false;
    };
  }, []);

  // Loads dashboard statistics and recent activity
  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError("");
      setNotificationError("");

      try {
        const {
          data: userData,
          error: userError,
        } = await supabase.auth.getUser();

        if (userError || !userData.user) {
          throw new Error(
            "Please sign in to view your dashboard."
          );
        }

        const user = userData.user;

        const sevenDaysAgo = new Date(
          Date.now() - 7 * DAY_MS
        ).toISOString();

        // Loads the user's statistics and notifications
        const [
          profileResult,
          requestsResult,
          prayersResult,
          notificationsResult,
        ] = await Promise.all([
          supabase
            .from("profiles")
            .select("display_name")
            .eq("id", user.id)
            .maybeSingle(),

          // PostgreSQL checks ownership internally so the browser
          // does not need direct access to prayer_requests.user_id.
          supabase.rpc("get_my_prayer_request_stats"),

          supabase
            .from("prayer_interactions")
            .select("id, created_at")
            .eq("user_id", user.id)
            .order("created_at", {
              ascending: false,
            }),

          supabase
            .from("notifications")
            .select(`
              id,
              request_id,
              type,
              source_id,
              is_read,
              created_at,
              prayer_requests (title)
            `)
            .eq("user_id", user.id)
            .order("created_at", {
              ascending: false,
            })
            .limit(20),
        ]);

        if (!active) return;

        if (
          requestsResult.error ||
          prayersResult.error
        ) {
          throw new Error(
            "Unable to load your prayer statistics."
          );
        }

        if (profileResult.error) {
          console.error(
            "Unable to load dashboard profile:",
            profileResult.error
          );
        }

        // Displays the user's first name
        const name =
          profileResult.data?.display_name?.trim();

        setDisplayName(
          name?.split(/\s+/)[0] || "Friend"
        );

        const ownRequests = requestsResult.data ?? [];
        const ownPrayers = prayersResult.data ?? [];

        // Calculates the Impact Summary
        setRequestsCreated(ownRequests.length);
        setPrayersOffered(ownPrayers.length);

        setPrayersReceived(
          ownRequests.reduce(
            (total, request) =>
              total + (request.prayed_count ?? 0),
            0
          )
        );

        setStreak(calculateStreak(ownPrayers));

        // Calculates the weekly prayer chart
        const weekDays = getLastSevenDays();

        ownPrayers.forEach((prayer) => {
          const day = weekDays.find(
            (item) =>
              item.key === dateKey(
                new Date(prayer.created_at)
              )
          );

          if (day) {
            day.count++;
          }
        });

        setWeeklyPrayers(weekDays);

        setWeeklyRequests(
          ownRequests.filter(
            (request) =>
              request.created_at >= sevenDaysAgo
          ).length
        );

        // Loads recent notifications
        if (notificationsResult.error) {
          console.error(
            "Unable to load notifications:",
            notificationsResult.error
          );

          setNotifications([]);
          setCommentPreviews({});
          setNotificationError(
            "Unable to load your recent activity."
          );
        } else {
          const recent =
            notificationsResult.data ?? [];

          setNotifications(recent);

          const commentIds = recent
            .filter(
              (item) => item.type === "comment"
            )
            .map((item) => item.source_id)
            .filter(Boolean);

          // Loads previews of comments
          if (commentIds.length > 0) {
            const {
              data: comments,
              error: previewError,
            } = await supabase
              .from("prayer_comments")
              .select("id, content")
              .in("id", commentIds);

            if (!active) return;

            if (previewError) {
              console.error(
                "Unable to load comment previews:",
                previewError
              );

              setCommentPreviews({});
            } else {
              const previews = {};

              (comments ?? []).forEach((comment) => {
                previews[comment.id] =
                  shortenText(comment.content);
              });

              setCommentPreviews(previews);
            }
          } else {
            setCommentPreviews({});
          }
        }

        // Calculates comments received this week
        const requestIds = ownRequests.map(
          (request) => request.id
        );

        if (requestIds.length > 0) {
          const {
            data: comments,
            error: commentsError,
          } = await supabase
            .from("prayer_comments")
            .select("id, created_at, user_id")
            .in("request_id", requestIds)
            .neq("user_id", user.id);

          if (!active) return;

          if (commentsError) {
            console.error(
              "Unable to load comment statistics:",
              commentsError
            );
          } else {
            setWeeklyComments(
              (comments ?? []).filter(
                (comment) =>
                  comment.created_at >= sevenDaysAgo
              ).length
            );
          }
        } else {
          setWeeklyComments(0);
        }
      } catch (err) {
        if (!active) return;

        console.error(
          "Dashboard loading error:",
          err
        );

        setError(
          err.message ||
            "Unable to load the dashboard."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  // Marks a notification as read before opening its request
  async function handleOpenNotification(notification) {
    if (openingNotificationId !== null) {
      return;
    }

    setOpeningNotificationId(notification.id);
    setNotificationError("");

    try {
      const {
        data: userData,
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !userData.user) {
        setNotificationError(
          "Please sign in to view this activity."
        );
        return;
      }

      if (!notification.is_read) {
        const {
          data,
          error: updateError,
        } = await supabase
          .from("notifications")
          .update({ is_read: true })
          .eq("id", notification.id)
          .eq("user_id", userData.user.id)
          .select("id, is_read")
          .maybeSingle();

        if (
          updateError ||
          !data?.is_read
        ) {
          console.error(
            "Unable to mark notification as read:",
            updateError
          );

          setNotificationError(
            "Unable to update this notification. Please try again."
          );
          return;
        }

        setNotifications((current) =>
          current.map((item) =>
            item.id === notification.id
              ? {
                  ...item,
                  is_read: true,
                }
              : item
          )
        );
      }

      navigate(
        `/requests/${notification.request_id}`
      );
    } catch (err) {
      console.error(
        "Notification navigation error:",
        err
      );

      setNotificationError(
        "Something went wrong while opening this activity."
      );
    } finally {
      setOpeningNotificationId(null);
    }
  }

  // Calculates totals used by the dashboard
  const unreadCount = notifications.filter(
    (item) => !item.is_read
  ).length;

  const weeklyTotal = weeklyPrayers.reduce(
    (sum, day) => sum + day.count,
    0
  );

  const maxWeeklyPrayers = Math.max(
    1,
    ...weeklyPrayers.map(
      (day) => day.count
    )
  );

  // Determines which existing featured media to show
  const featuredVideoUrl =
    featured.media_type === "youtube"
      ? getYouTubeEmbedUrl(featured.video_url)
      : null;

  const featuredImageUrl =
    featured.media_type === "image"
      ? getFeaturedImageUrl(featured.image_path)
      : "";

  if (loading) {
    return (
      <section className="dashboard">
        <p
          className="dashboard-loading"
          role="status"
        >
          Loading your dashboard...
        </p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="dashboard">
        <p
          className="dashboard-error"
          role="alert"
        >
          {error}
        </p>
      </section>
    );
  }

  return (
    <section className="dashboard">
      {/* Welcome message */}
      <header className="dashboard-welcome">
        <h1>
          Welcome back, {displayName}! 👋
        </h1>

        <p>
          Here's what's happening in your prayer community.
        </p>
      </header>

      <div className="dashboard-grid">
        <div className="dashboard-main">
          {/* Custom cards above Impact Summary */}
          <HomepageCards placement="above_impact" />

          {/* Impact Summary */}
          <section className="dashboard-card">
            <h2>Impact Summary</h2>

            <div className="dashboard-impact-grid">
              <div className="dashboard-impact-item">
                <img
                  src={prayersOfferedIcon}
                  alt=""
                  className="dashboard-impact-image"
                />

                <div>
                  <strong>{prayersOffered}</strong>
                  <span>Prayers Offered</span>
                  <small>All time</small>
                </div>
              </div>

              <div className="dashboard-impact-item">
                <img
                  src={requestsCreatedIcon}
                  alt=""
                  className="dashboard-impact-image"
                />

                <div>
                  <strong>{requestsCreated}</strong>
                  <span>Requests Created</span>
                  <small>All time</small>
                </div>
              </div>

              <div className="dashboard-impact-item">
                <img
                  src={prayersReceivedIcon}
                  alt=""
                  className="dashboard-impact-image"
                />

                <div>
                  <strong>{prayersReceived}</strong>
                  <span>Prayers Received</span>
                  <small>All time</small>
                </div>
              </div>
            </div>
          </section>

          {/* Recent Activity */}
          <section className="dashboard-card dashboard-activity">
            <div className="dashboard-section-heading">
              <h2>Recent Activity</h2>

              {unreadCount > 0 && (
                <span className="dashboard-unread-count">
                  {unreadCount} unread
                </span>
              )}
            </div>

            {notificationError && (
              <p
                className="dashboard-error"
                role="alert"
              >
                {notificationError}
              </p>
            )}

            {notifications.length === 0 ? (
              <div className="dashboard-activity-empty">
                <p>
                  No recent activity yet. When someone
                  prays for or comments on your requests,
                  you'll see it here.
                </p>
              </div>
            ) : (
              <div className="dashboard-activity-list">
                {notifications
                  .slice(0, 5)
                  .map((notification) => {
                    const isPrayer =
                      notification.type === "prayer";

                    const requestTitle =
                      notification.prayer_requests?.title ||
                      "Your prayer request";

                    const commentPreview =
                      commentPreviews[
                        notification.source_id
                      ];

                    const headline = isPrayer
                      ? `${requestTitle} received a prayer`
                      : `${requestTitle} has a new comment`;

                    const description = isPrayer
                      ? "Someone in your community prayed for your request."
                      : commentPreview
                        ? `“${commentPreview}”`
                        : "Someone shared a comment on your request.";

                    return (
                      <button
                        key={notification.id}
                        type="button"
                        className={`dashboard-activity-item${
                          notification.is_read
                            ? ""
                            : " is-unread"
                        }`}
                        onClick={() =>
                          handleOpenNotification(notification)
                        }
                        disabled={
                          openingNotificationId !== null
                        }
                      >
                        <span className="dashboard-activity-icon">
                          <ActivityIcon
                            type={notification.type}
                          />
                        </span>

                        <span className="dashboard-activity-copy">
                          <strong>{headline}</strong>
                          <span>{description}</span>
                        </span>

                        <time
                          className="dashboard-activity-time"
                          dateTime={notification.created_at}
                        >
                          {formatRelativeDate(
                            notification.created_at
                          )}
                        </time>

                        <span
                          className="dashboard-activity-arrow"
                          aria-hidden="true"
                        >
                          →
                        </span>
                      </button>
                    );
                  })}
              </div>
            )}

            <Link
              to="/add-request"
              className="dashboard-submit-link"
            >
              <span aria-hidden="true">⊕</span>
              Submit Prayer Request
            </Link>
          </section>

          {/* Custom cards below Recent Activity */}
          <HomepageCards placement="below_activity" />

          {/* Custom cards above Featured Encouragement */}
          <HomepageCards placement="above_featured" />

          {/* Existing Featured Encouragement */}
          <section className="dashboard-card dashboard-featured">
            <div className="dashboard-section-heading">
              <h2>
                {featured.section_heading ||
                  "Featured Encouragement"}
              </h2>

              <Link
                to="/requests"
                className="dashboard-featured-view-all"
              >
                View all →
              </Link>
            </div>

            <div className="dashboard-featured-content">
              {/* Featured image */}
              {featuredImageUrl ? (
                <div
                  className="dashboard-featured-art"
                  style={{
                    overflow: "hidden",
                    aspectRatio: "16 / 9",
                    background: "#f2eee5",
                  }}
                >
                  <img
                    src={featuredImageUrl}
                    alt="Featured community encouragement"
                    loading="lazy"
                    style={{
                      display: "block",
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />
                </div>
              ) : featuredVideoUrl ? (
                /* Featured YouTube video */
                <div
                  className="dashboard-featured-art"
                  style={{
                    overflow: "hidden",
                    aspectRatio: "16 / 9",
                    background: "#263d30",
                  }}
                >
                  <iframe
                    title="Pray 4 Me Featured Introduction Video"
                    src={featuredVideoUrl}
                    loading="lazy"
                    allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    style={{
                      width: "100%",
                      height: "100%",
                      display: "block",
                      border: 0,
                    }}
                  />
                </div>
              ) : (
                /* Original sunrise illustration */
                <div
                  className="dashboard-featured-art"
                  role="img"
                  aria-label="Illustration of a warm sunrise over hills"
                >
                  <span className="dashboard-featured-sun" />

                  <span className="dashboard-featured-hill dashboard-featured-hill-back" />

                  <span className="dashboard-featured-hill dashboard-featured-hill-front" />

                  <span className="dashboard-featured-art-caption">
                    Faith · Hope · Community
                  </span>
                </div>
              )}

              {/* Featured message */}
              <div className="dashboard-featured-copy">
                <span className="dashboard-featured-label">
                  {featured.label}
                </span>

                <h3>{featured.title}</h3>

                <p>{featured.description}</p>

                <Link
                  to={
                    featured.button_path?.startsWith("/") &&
                    !featured.button_path.startsWith("//")
                      ? featured.button_path
                      : "/requests"
                  }
                  className="dashboard-featured-link"
                >
                  {featured.button_text} →
                </Link>
              </div>
            </div>
          </section>

          {/* Custom cards below Featured Encouragement */}
          <HomepageCards placement="below_featured" />
        </div>

        {/* Right dashboard column */}
        <aside className="dashboard-sidebar">
          {/* Weekly Activity */}
          <section className="dashboard-card dashboard-chart-card">
            <h2>Weekly Activity</h2>

            <p className="dashboard-chart-description">
              Prayers you've offered over the last 7 days
            </p>

            <div
              className="dashboard-chart"
              role="img"
              aria-label={`Prayers offered during the last seven days: ${weeklyPrayers
                .map(
                  (day) =>
                    `${day.label} ${day.count}`
                )
                .join(", ")}`}
            >
              {weeklyPrayers.map((day) => (
                <div
                  className="dashboard-chart-column"
                  key={day.key}
                >
                  <div className="dashboard-chart-track">
                    <div
                      className="dashboard-chart-bar"
                      style={{
                        height: `${
                          (day.count / maxWeeklyPrayers) *
                          100
                        }%`,
                      }}
                    />
                  </div>

                  <span>{day.label}</span>
                </div>
              ))}
            </div>
          </section>

          {/* This Week */}
          <section className="dashboard-card dashboard-week-card">
            <h2>This Week</h2>

            <div className="dashboard-week-row">
              <span>Prayers Offered</span>
              <strong>{weeklyTotal}</strong>
            </div>

            <div className="dashboard-week-row">
              <span>Requests Created</span>
              <strong>{weeklyRequests}</strong>
            </div>

            <div className="dashboard-week-row">
              <span>Comments Received</span>
              <strong>{weeklyComments}</strong>
            </div>

            <div className="dashboard-week-row">
              <span>Unread Activity</span>
              <strong>{unreadCount}</strong>
            </div>
          </section>

          {/* Prayer Streak */}
          <section className="dashboard-card dashboard-streak-card">
            <h2>Streak</h2>

            <div className="dashboard-streak-content">
              <span
                className="dashboard-streak-icon"
                aria-hidden="true"
              >
                <img
                  src={streakFlameIcon}
                  alt=""
                  style={{
                    display: "block",
                    width: "48px",
                    height: "48px",
                    objectFit: "contain",
                  }}
                />
              </span>

              <div>
                <strong>{streak}</strong>
                <span>Days of Prayer</span>

                <small>
                  {streak > 0
                    ? "Keep it going!"
                    : "Start praying today!"}
                </small>
              </div>
            </div>
          </section>
        </aside>
      </div>

      {/* Homepage scripture from Supabase */}
      <footer className="dashboard-scripture">
        <span className="dashboard-scripture-mark">
          “
        </span>

        <div>
          <p>{dashboardScripture.text}</p>
          <span>{dashboardScripture.reference}</span>
        </div>
      </footer>
    </section>
  );
}

export default Home;
