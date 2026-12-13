import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarCheck2, MapPin, RefreshCw, UserRound } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import TimetableView from "../../components/timetable/TimetableView.jsx";
import { getStudentTimetable, getStudentTimetableChanges } from "../../services/studentService.js";
import { extractList, formatTimeRange, isApprovedAdjustment } from "../../utils/dataHelpers.js";

export default function StudentTimetableChangesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(searchParams.get("date") || today);
  const [changes, setChanges] = useState([]);
  const [timetable, setTimetable] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    const [changesRes, ttRes] = await Promise.allSettled([
      getStudentTimetableChanges({ date }),
      getStudentTimetable({ date, view: "day" }),
    ]);

    if (changesRes.status === "rejected" && ttRes.status === "rejected") {
      setError(changesRes.reason?.message || "Unable to load date-specific timetable changes.");
    } else if (changesRes.status === "rejected" || ttRes.status === "rejected") {
      setError("Some timetable details could not be loaded from the backend.");
    }

    if (changesRes.status === "fulfilled") {
      setChanges(extractList(changesRes.value, ["changes", "adjustments", "entries", "data"]));
    }
    if (ttRes.status === "fulfilled") {
      setTimetable(extractList(ttRes.value, ["entries", "timetable", "classes", "data"]));
    }
    setLoading(false);
  }, [date]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function handleDateChange(nextDate) {
    setDate(nextDate);
    const next = new URLSearchParams(searchParams);
    next.set("date", nextDate);
    setSearchParams(next, { replace: true });
  }

  const approvedChanges = useMemo(
    () => changes.filter((entry) => isApprovedAdjustment(entry) || String(entry.status ?? "").toLowerCase() === "approved"),
    [changes],
  );

  const approvedSchedule = useMemo(
    () =>
      timetable.filter((entry) => {
        const status = String(entry?.adjustment_status ?? entry?.status ?? "").toLowerCase();
        return !["pending", "unapproved", "recommended", "draft"].includes(status) || entry?.is_master;
      }),
    [timetable],
  );

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader
          title="Date-Specific Timetable Changes"
          description="Select a date to view approved faculty, classroom, or period adjustments without altering the weekly master timetable."
          action={
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
            >
              <RefreshCw size={16} aria-hidden="true" /> Refresh
            </button>
          }
        />

        <div className="mb-6 flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Select Date
            <input
              type="date"
              value={date}
              onChange={(event) => handleDateChange(event.target.value)}
              className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal normal-case text-slate-800"
            />
          </label>
          <p className="text-xs text-slate-500">
            Read-only view · Only approved adjustments are shown as final changes
          </p>
        </div>

        {error && <AlertBanner variant="warning" title="Data availability" message={error} className="mb-6" />}

        {loading ? (
          <LoadingState label="Loading date-specific timetable changes..." />
        ) : (
          <div className="space-y-6">
            <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
                <CalendarCheck2 size={18} className="text-indigo-600" aria-hidden="true" />
                <div>
                  <h2 className="font-semibold text-slate-900">Approved Adjustments for {date}</h2>
                  <p className="text-xs text-slate-500">
                    Unapproved or pending substitution requests are excluded
                  </p>
                </div>
              </div>
              {approvedChanges.length ? (
                <div className="divide-y divide-slate-100">
                  {approvedChanges.map((item, index) => (
                    <div key={item.id ?? index} className="flex flex-col justify-between gap-3 bg-amber-50/30 px-5 py-4 sm:flex-row sm:items-center">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-900">
                            Period {item.period ?? item.period_number ?? "—"} ·{" "}
                            {item.subject_name ?? item.subject ?? "Updated Class"}
                          </span>
                          <StatusBadge status="approved" label="Approved Change" />
                        </div>
                        <p className="text-xs text-slate-600">{formatTimeRange(item)}</p>
                        <div className="flex flex-wrap gap-4 text-xs text-slate-700">
                          <span className="inline-flex items-center gap-1.5">
                            <UserRound size={13} aria-hidden="true" />
                            Faculty: <strong>{item.faculty_name ?? item.faculty ?? "—"}</strong>
                            {item.original_faculty ? ` (was ${item.original_faculty})` : ""}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin size={13} aria-hidden="true" />
                            Classroom: <strong>{item.classroom ?? item.room ?? "—"}</strong>
                            {item.building || item.location ? ` (${item.building ?? item.location})` : ""}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-5">
                  <EmptyState
                    title="No approved changes on this date"
                    description="No approved timetable modifications exist for the selected date."
                  />
                </div>
              )}
            </section>

            <TimetableView
              title={`Authorised Schedule for ${date}`}
              subtitle="Weekly master timetable remains unchanged; approved adjustments are highlighted"
              entries={approvedSchedule}
              date={date}
              onDateChange={handleDateChange}
              showViewToggle={false}
              emptyTitle="No classes on this date"
              emptyDescription="No timetable entries were returned for this date."
            />
          </div>
        )}
      </div>
    </div>
  );
}
