export const toArray = (value) => (Array.isArray(value) ? value : []);

export function toLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function metricValue(data, keys, fallback = null) {
  for (const key of keys) {
    if (data?.[key] !== undefined && data?.[key] !== null) return data[key];
  }
  return fallback;
}

export function withQuery(path, params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  });
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export function extractList(payload, keys = ["entries", "items", "data", "results"]) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  for (const key of keys) {
    if (Array.isArray(payload[key])) return payload[key];
  }
  return [];
}

export function firstDateValue(item) {
  return (
    item?.date ??
    item?.scheduled_date ??
    item?.absence_date ??
    item?.compensation_date ??
    item?.request_date ??
    item?.created_at?.slice(0, 10) ??
    ""
  );
}

export function isApprovedAdjustment(entry) {
  if (!entry || typeof entry !== "object") return false;
  const status = String(entry.adjustment_status ?? entry.status ?? "").toLowerCase();
  if (status === "pending" || status === "unapproved" || status === "recommended" || status === "declined" || status === "rejected") {
    return false;
  }
  return Boolean(
    entry.adjusted ||
    entry.is_adjustment ||
    entry.is_approved_adjustment ||
    status === "approved" ||
    status === "adjusted" ||
    status === "substituted" ||
    status === "reassigned" ||
    status === "cancelled",
  );
}

export function formatTimeRange(entry) {
  const start = entry?.start_time ?? entry?.from_time;
  const end = entry?.end_time ?? entry?.to_time;
  if (start && end) return `${start} – ${end}`;
  return entry?.time ?? entry?.class_time ?? entry?.time_slot ?? start ?? "—";
}
