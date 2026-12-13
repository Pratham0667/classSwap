import { ChevronRight } from "lucide-react";

const TONE_CLASSES = {
  blue: "bg-blue-50 text-blue-600",
  indigo: "bg-indigo-50 text-indigo-600",
  amber: "bg-amber-50 text-amber-600",
  violet: "bg-violet-50 text-violet-600",
  red: "bg-red-50 text-red-600",
  green: "bg-green-50 text-green-600",
};

/**
 * Summary KPI card matching the Dean Dashboard card design.
 */
export default function MetricCard({
  label,
  value,
  suffix = "",
  subtext = "",
  icon: Icon,
  tone = "blue",
  onClick,
  actionLabel = "View details",
}) {
  const displayValue =
    value === undefined || value === null || value === ""
      ? "—"
      : typeof value === "number" || (!Number.isNaN(Number(value)) && value !== "")
        ? `${Number(value).toLocaleString()}${suffix}`
        : `${value}${suffix}`;

  const interactive = typeof onClick === "function";
  const Component = interactive ? "button" : "div";

  return (
    <Component
      type={interactive ? "button" : undefined}
      onClick={onClick}
      className={`group rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition ${
        interactive
          ? "cursor-pointer hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-3 truncate text-2xl font-bold text-slate-900">{displayValue}</p>
          {subtext && <p className="mt-1 truncate text-xs text-slate-500">{subtext}</p>}
        </div>
        {Icon && (
          <span className={`shrink-0 rounded-lg p-2 ${TONE_CLASSES[tone] ?? TONE_CLASSES.blue}`}>
            <Icon size={20} aria-hidden="true" />
          </span>
        )}
      </div>
      {interactive && (
        <span className="mt-3 inline-flex items-center text-xs font-semibold text-blue-700 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
          {actionLabel} <ChevronRight size={14} aria-hidden="true" />
        </span>
      )}
    </Component>
  );
}
