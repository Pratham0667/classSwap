import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, ChevronRight, RefreshCw } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  getNotificationFeed,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../services/notificationService.js";
import { firstDateValue } from "../../utils/dataHelpers.js";

function resolveNotificationTarget(item, role) {
  if (item?.link) return item.link;
  const type = String(item?.type ?? item?.category ?? "").toLowerCase();
  const date = firstDateValue(item);

  if (role === "student") {
    return date ? `/student/changes?date=${encodeURIComponent(date)}` : "/student/changes";
  }
  if (role === "faculty") {
    if (type.includes("request") || type.includes("substitution")) return "/inbox";
    if (type.includes("comp")) return "/faculty/compensation";
    if (type.includes("absence") || type.includes("affected")) return "/faculty/affected-classes";
    if (type.includes("timetable") || type.includes("adjustment")) {
      return date ? `/timetable?date=${encodeURIComponent(date)}` : "/timetable";
    }
  }
  return "/inbox";
}

export default function NotificationsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [filter, setFilter] = useState("all");
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setNotifications(await getNotificationFeed(user?.role));
    } catch (err) {
      setNotifications([]);
      setError(err.message || "Unable to load notifications from the backend.");
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const filteredNotifications = useMemo(() => {
    if (filter === "unread") {
      return notifications.filter((item) => item.is_read === false || item.read === false);
    }
    return notifications;
  }, [notifications, filter]);

  const unreadCount = useMemo(
    () => notifications.filter((item) => item.is_read === false || item.read === false).length,
    [notifications],
  );

  async function handleNotificationClick(item) {
    setActionError("");
    const id = item.id ?? item.notification_id;
    const isUnread = item.is_read === false || item.read === false;
    if (id && isUnread && !item._transient) {
      try {
        await markNotificationRead(id);
        setNotifications((prev) =>
          prev.map((entry) =>
            (entry.id ?? entry.notification_id) === id ? { ...entry, is_read: true, read: true } : entry,
          ),
        );
      } catch (err) {
        setActionError(err.message || "Could not update read state.");
      }
    }
    navigate(resolveNotificationTarget(item, user?.role));
  }

  async function handleMarkAllRead() {
    if (markingAll || !unreadCount) return;
    setMarkingAll(true);
    setActionError("");
    try {
      await markAllNotificationsRead();
      await loadNotifications();
    } catch (err) {
      setActionError(err.message || "Failed to mark all notifications as read.");
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader
          title="Notifications"
          description="Timetable updates, substitution confirmations, absence status alerts, and compensation reminders."
          action={
            <div className="flex flex-wrap gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={markingAll}
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
                >
                  <CheckCheck size={16} aria-hidden="true" />
                  {markingAll ? "Marking..." : "Mark all read"}
                </button>
              )}
              <button
                type="button"
                onClick={loadNotifications}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
              >
                <RefreshCw size={16} aria-hidden="true" /> Refresh
              </button>
            </div>
          }
        />

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="flex rounded-lg border border-slate-200 p-1" role="tablist" aria-label="Notification filter">
            {[
              { id: "all", label: `All (${notifications.length})` },
              { id: "unread", label: `Unread (${unreadCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                  filter === tab.id ? "bg-indigo-700 text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500">Click any notification to open the related timetable or request</p>
        </div>

        {error && <AlertBanner variant="warning" title="Data availability" message={error} className="mb-6" />}
        {actionError && <AlertBanner variant="error" title="Notification error" message={actionError} className="mb-6" />}

        {loading ? (
          <LoadingState label="Loading notifications..." />
        ) : filteredNotifications.length ? (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="divide-y divide-slate-100">
              {filteredNotifications.map((item, index) => {
                const unread = item.is_read === false || item.read === false;
                const detail = item.description ?? item.message;
                return (
                  <button
                    key={item.id ?? index}
                    type="button"
                    onClick={() => handleNotificationClick(item)}
                    className={`flex w-full items-start gap-3 px-5 py-4 text-left hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 ${
                      unread ? "bg-indigo-50/40" : ""
                    }`}
                  >
                    <span className={`mt-0.5 rounded-lg p-2 ${unread ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-500"}`}>
                      <Bell size={16} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {item.title ?? item.message ?? "Notification"}
                        </span>
                        <StatusBadge
                          status={unread ? "scheduled" : "completed"}
                          label={unread ? "Unread" : "Read"}
                        />
                        {item.type && (
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                            {String(item.type).replace(/_/g, " ")}
                          </span>
                        )}
                      </div>
                      {detail && detail !== item.title && (
                        <p className="mt-1 text-sm text-slate-600">{detail}</p>
                      )}
                      {firstDateValue(item) && (
                        <p className="mt-1 text-xs text-slate-400">{firstDateValue(item)}</p>
                      )}
                    </div>
                    <ChevronRight size={18} className="mt-1 shrink-0 text-slate-300" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <EmptyState
            title={filter === "unread" ? "No unread notifications" : "No notifications"}
            description="Notifications returned by the service will appear here."
          />
        )}
      </div>
    </div>
  );
}
