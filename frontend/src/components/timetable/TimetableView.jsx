import { CalendarDays, Clock3, MapPin, UserRound } from "lucide-react";
import EmptyState from "../common/EmptyState.jsx";
import StatusBadge from "../common/StatusBadge.jsx";
import { formatTimeRange, isApprovedAdjustment } from "../../utils/dataHelpers.js";
import DetailedTimetableView from "./DetailedTimetableView.jsx";

/**
 * Shared timetable display used across Faculty, Student, and role timetable pages.
 * Never alters the master schedule; visually separates approved date-specific adjustments.
 */
export default function TimetableView({
  entries = [],
  view = "day",
  onViewChange,
  date,
  onDateChange,
  showSection = true,
  showFaculty = true,
  showViewToggle = true,
  readOnlyNotice = "",
  emptyTitle = "No timetable entries",
  emptyDescription = "No scheduled classes were returned for the selected date.",
  title = "Timetable",
  subtitle = "Date-specific adjustments remain separate from the master timetable",
  scheduleLayout = false,
}) {
  if (scheduleLayout) {
    return (
      <DetailedTimetableView
        entries={entries}
        view={view}
        onViewChange={onViewChange}
        date={date}
        onDateChange={onDateChange}
        showFaculty={showFaculty}
        showViewToggle={showViewToggle}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
        title={title}
        subtitle={subtitle}
      />
    );
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="font-semibold text-slate-900">{title}</h2>
          <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {onDateChange && (
            <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <span>Date</span>
              <input
                type="date"
                value={date}
                onChange={(event) => onDateChange(event.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-normal normal-case text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </label>
          )}
          {showViewToggle && onViewChange && (
            <div className="flex rounded-lg border border-slate-200 p-1" role="group" aria-label="Timetable view">
              {["day", "week"].map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => onViewChange(option)}
                  aria-pressed={view === option}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    view === option ? "bg-blue-600 text-white" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {readOnlyNotice && (
        <div className="border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-xs text-slate-600">
          {readOnlyNotice}
        </div>
      )}

      {entries.length ? (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  {view === "week" && <th className="px-4 py-3">Day / Date</th>}
                  <th className="px-4 py-3">Period &amp; Time</th>
                  <th className="px-4 py-3">Subject</th>
                  {showSection && <th className="px-4 py-3">Section &amp; Semester</th>}
                  {showFaculty && <th className="px-4 py-3">Faculty</th>}
                  <th className="px-4 py-3">Classroom</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Schedule Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((entry, index) => {
                  const adjusted = isApprovedAdjustment(entry);
                  const room = entry.classroom ?? entry.room ?? entry.room_number ?? "—";
                  const building = entry.building ?? entry.location ?? "";
                  const duration = entry.duration_minutes
                    ? `${entry.duration_minutes} mins`
                    : entry.duration ?? "—";
                  const sectionText = [
                    entry.section_name ?? entry.section,
                    entry.semester ? `Sem ${entry.semester}` : null,
                    entry.year ? `Year ${entry.year}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <tr
                      key={entry.id ?? `${entry.period ?? index}-${index}`}
                      className={adjusted ? "bg-amber-50/40 hover:bg-amber-50/70" : "hover:bg-slate-50"}
                    >
                      {view === "week" && (
                        <td className="px-4 py-3 text-slate-600">
                          <span className="font-medium text-slate-800">{entry.day ?? entry.day_name ?? "—"}</span>
                          {entry.date && <span className="block text-xs text-slate-500">{entry.date}</span>}
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <span className="font-semibold text-slate-800">
                          Period {entry.period ?? entry.period_number ?? "—"}
                        </span>
                        <span className="block text-xs text-slate-500">{formatTimeRange(entry)}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-slate-900">
                          {entry.subject_name ?? entry.subject ?? "—"}
                        </span>
                        {entry.subject_code && (
                          <span className="block text-xs text-slate-500">{entry.subject_code}</span>
                        )}
                        {adjusted && entry.original_subject && entry.original_subject !== (entry.subject_name ?? entry.subject) && (
                          <span className="block text-xs text-amber-700">
                            Original: {entry.original_subject}
                          </span>
                        )}
                      </td>
                      {showSection && (
                        <td className="px-4 py-3 text-slate-700">{sectionText || "—"}</td>
                      )}
                      {showFaculty && (
                        <td className="px-4 py-3 text-slate-700">
                          <span>{entry.faculty_name ?? entry.faculty ?? "—"}</span>
                          {adjusted && entry.original_faculty && entry.original_faculty !== (entry.faculty_name ?? entry.faculty) && (
                            <span className="block text-xs text-amber-700">
                              Originally: {entry.original_faculty}
                            </span>
                          )}
                        </td>
                      )}
                      <td className="px-4 py-3 text-slate-700">
                        <span>{room}</span>
                        {building && <span className="block text-xs text-slate-500">{building}</span>}
                        {adjusted && entry.original_classroom && entry.original_classroom !== room && (
                          <span className="block text-xs text-amber-700">
                            Original room: {entry.original_classroom}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{duration}</td>
                      <td className="px-4 py-3">
                        {adjusted ? (
                          <StatusBadge status="approved" label={entry.adjustment_label ?? "Approved Change"} />
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
                            Master timetable
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-slate-100 md:hidden">
            {entries.map((entry, index) => {
              const adjusted = isApprovedAdjustment(entry);
              const room = entry.classroom ?? entry.room ?? entry.room_number ?? "—";
              const building = entry.building ?? entry.location ?? "";
              return (
                <div
                  key={entry.id ?? `mobile-${index}`}
                  className={`space-y-2 p-4 ${adjusted ? "bg-amber-50/40" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                        {view === "week" && (entry.day ?? entry.day_name) ? `${entry.day ?? entry.day_name} · ` : ""}
                        Period {entry.period ?? entry.period_number ?? "—"}
                      </p>
                      <h3 className="mt-0.5 font-semibold text-slate-900">
                        {entry.subject_name ?? entry.subject ?? "—"}
                      </h3>
                    </div>
                    {adjusted ? (
                      <StatusBadge status="approved" label={entry.adjustment_label ?? "Approved Change"} />
                    ) : (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs text-slate-600">
                        Master
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock3 size={14} aria-hidden="true" />
                      {formatTimeRange(entry)}
                      {entry.duration_minutes ? ` (${entry.duration_minutes} mins)` : ""}
                    </span>
                    {showSection && (
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays size={14} aria-hidden="true" />
                        {[entry.section_name ?? entry.section, entry.semester ? `Sem ${entry.semester}` : null]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </span>
                    )}
                    {showFaculty && (
                      <span className="inline-flex items-center gap-1.5">
                        <UserRound size={14} aria-hidden="true" />
                        {entry.faculty_name ?? entry.faculty ?? "—"}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin size={14} aria-hidden="true" />
                      {room}
                      {building ? ` (${building})` : ""}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="p-5">
          <EmptyState title={emptyTitle} description={emptyDescription} />
        </div>
      )}
    </section>
  );
}
