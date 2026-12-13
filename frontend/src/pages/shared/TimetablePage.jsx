import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import TimetableView from "../../components/timetable/TimetableView.jsx";
import { getTimetable } from "../../services/timetableService.js";
import { extractList, toLocalDateKey } from "../../utils/dataHelpers.js";
import { useAuth } from "../../context/AuthContext.jsx";

export default function TimetablePage() {
  const { user, selectedDepartment } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [date, setDate] = useState(searchParams.get("date") || toLocalDateKey());
  const [view, setView] = useState("day");
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadTimetable = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ date, view });
      const departmentId = selectedDepartment?.id ?? selectedDepartment?.department_id;
      if (departmentId && ["dean", "super_admin"].includes(user?.role)) {
        params.set("department_id", departmentId);
      }
      const data = await getTimetable(`?${params.toString()}`);
      setEntries(extractList(data, ["entries", "timetable", "classes", "data"]));
    } catch (loadError) {
      setEntries([]);
      setError(loadError.message || "Unable to load the timetable.");
    } finally {
      setLoading(false);
    }
  }, [date, view, selectedDepartment, user?.role]);

  useEffect(() => {
    loadTimetable();
  }, [loadTimetable]);

  const visibleEntries = useMemo(
    () => entries.filter((entry) => {
      const status = String(entry.adjustment_status ?? entry.status ?? "").toLowerCase();
      return !["pending", "unapproved", "draft", "declined", "rejected"].includes(status)
        || entry.is_master
        || entry.is_approved_adjustment;
    }),
    [entries],
  );

  function changeDate(nextDate) {
    setDate(nextDate);
    const next = new URLSearchParams(searchParams);
    next.set("date", nextDate);
    setSearchParams(next, { replace: true });
  }

  const title = user?.role === "faculty"
    ? "My Personal Timetable"
    : user?.role === "student"
      ? "Student Timetable"
      : "Department Timetable";

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader
          title={title}
          description="Live timetable data from the ClassSwap backend."
        />
        {error && <AlertBanner variant="warning" title="Timetable unavailable" message={error} className="mb-6" />}
        {loading ? (
          <LoadingState label="Loading timetable..." />
        ) : (
          <TimetableView
            title={title}
            subtitle="Authorized timetable entries with approved date adjustments"
            entries={visibleEntries}
            date={date}
            onDateChange={changeDate}
            view={view}
            onViewChange={setView}
            emptyTitle="No classes scheduled"
            emptyDescription="No timetable entries were returned for the selected date."
          />
        )}
      </div>
    </div>
  );
}
