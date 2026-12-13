import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, ChevronRight } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { firstDateValue } from "../../utils/dataHelpers.js";
import { getNotificationFeed } from "../../services/notificationService.js";

function targetForNotification(item, role) {
  if (item?.link) return item.link;
  const type = String(item?.type ?? item?.category ?? "").toLowerCase();
  const date = firstDateValue(item);
  if (role === "faculty") {
    if (type.includes("request") || type.includes("substitution")) return "/inbox";
    if (type.includes("comp")) return "/faculty/compensation";
    if (type.includes("absence") || type.includes("affected")) return "/faculty/affected-classes";
    if (type.includes("timetable") || type.includes("adjustment")) {
      return date ? `/timetable?date=${encodeURIComponent(date)}` : "/timetable";
    }
  }
  return "/notifications";
}

export default function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const containerRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);

  useEffect(() => {
    let active = true;
    const load = () => getNotificationFeed(user?.role)
      .then((feed) => { if (active) setItems(feed); })
      .catch(() => { if (active) setItems([]); });
    load();
    const refresh = window.setInterval(load, 30000);
    return () => {
      active = false;
      window.clearInterval(refresh);
    };
  }, [user?.role]);

  useEffect(() => {
    if (!open) return undefined;
    function handleOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    function handleEsc(event) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const unreadCount = items.filter((item) => item.is_read === false || item.read === false).length;

  function handleItemClick(item) {
    setOpen(false);
    navigate(targetForNotification(item, user?.role));
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((previous) => !previous);
        }}
        aria-label={`Notifications${unreadCount ? ` (${unreadCount} unread)` : ""}`}
        aria-expanded={open}
        className="relative inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <Bell size={18} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <span className="text-sm font-semibold text-slate-900">Notifications</span>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate("/notifications");
              }}
              className="text-xs font-semibold text-indigo-700 hover:underline"
            >
              View all
            </button>
          </div>
          {items.length ? (
            <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
              {items.slice(0, 5).map((item, idx) => {
                const unread = item.is_read === false || item.read === false;
                return (
                  <button
                    key={item.id ?? idx}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`flex w-full items-start gap-2.5 px-4 py-3 text-left hover:bg-slate-50 ${
                      unread ? "bg-indigo-50/40" : ""
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {item.title ?? item.message ?? "Notification"}
                      </p>
                      {item.message && item.message !== item.title && <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">{item.message}</p>}
                      {firstDateValue(item) && (
                        <p className="mt-0.5 text-[11px] text-slate-500">{firstDateValue(item)}</p>
                      )}
                    </div>
                    <ChevronRight size={14} className="mt-0.5 shrink-0 text-slate-300" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="px-4 py-6 text-center text-xs text-slate-500">
              No notifications.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
