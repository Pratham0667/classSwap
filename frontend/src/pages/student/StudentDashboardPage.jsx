import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CalendarCheck2, CalendarDays, Clock3 } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import TimetableView from "../../components/timetable/TimetableView.jsx";
import MetricCard from "../../components/dashboard/MetricCard.jsx";
import { getStudentDashboard, getStudentTimetable } from "../../services/studentService.js";
import { extractList, toLocalDateKey } from "../../utils/dataHelpers.js";

export default function StudentDashboardPage() {
  const navigate = useNavigate();
  const [date, setDate] = useState(toLocalDateKey());
  const [dashboard, setDashboard] = useState(null);
  const [timetable, setTimetable] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const results = await Promise.allSettled([
      getStudentDashboard({ date }),
      getStudentTimetable({ date }),
    ]);
    if (results.every((result) => result.status === "rejected")) {
      setError(results[0].reason?.message || "Unable to load student timetable data.");
    }
    if (results[0].status === "fulfilled") setDashboard(results[0].value);
    if (results[1].status === "fulfilled") setTimetable(extractList(results[1].value, ["entries", "timetable", "classes", "data"]));
    setLoading(false);
  }, [date]);

  useEffect(() => { load(); }, [load]);

  const nextClass = dashboard?.next_class;
  const cards = [
    { label: "Today's Classes", value: dashboard?.today_classes, icon: CalendarDays, tone: "blue", onClick: () => navigate("/timetable") },
    { label: "Next Class", value: nextClass?.subject_name ?? "—", subtext: nextClass ? `Period ${nextClass.period}` : "", icon: Clock3, tone: "indigo", onClick: () => navigate("/timetable") },
    { label: "Timetable Changes", value: dashboard?.timetable_changes_today, icon: CalendarCheck2, tone: "amber", onClick: () => navigate("/student/changes") },
    { label: "Unread Notifications", value: dashboard?.unread_notifications, icon: Bell, tone: "green", onClick: () => navigate("/notifications") },
  ];

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader title="Student Dashboard" description="Live timetable and approved schedule updates." />
        {error && <AlertBanner variant="warning" title="Data availability" message={error} className="mb-6" />}
        {loading ? <LoadingState label="Loading your timetable..." /> : (
          <>
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {cards.map((card) => <MetricCard key={card.label} {...card} />)}
            </section>
            <div className="mt-6">
              <TimetableView title="Today's Timetable" subtitle="Authorized department schedule" entries={timetable} date={date} onDateChange={setDate} readOnlyNotice="Read-only student timetable" emptyTitle="No classes scheduled" emptyDescription="No timetable entries were returned." />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
