import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarDays, Clock3, CheckCircle2, GraduationCap, AlertTriangle } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import MetricCard from "../../components/dashboard/MetricCard.jsx";
import TimetableView from "../../components/timetable/TimetableView.jsx";
import { getFacultyDashboard, getFacultyTimetable } from "../../services/facultyService.js";
import { getSubstitutionRequests } from "../../services/requestService.js";
import { extractList, toLocalDateKey } from "../../utils/dataHelpers.js";

export default function FacultyDashboardPage() {
  const navigate = useNavigate();
  const [date, setDate] = useState(toLocalDateKey());
  const [dashboard, setDashboard] = useState(null);
  const [timetable, setTimetable] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const results = await Promise.allSettled([
      getFacultyDashboard({ date }),
      getFacultyTimetable({ date }),
      getSubstitutionRequests({ status: "pending" }),
    ]);
    if (results.every((result) => result.status === "rejected")) {
      setError(results[0].reason?.message || "Unable to load faculty dashboard data.");
    }
    if (results[0].status === "fulfilled") setDashboard(results[0].value);
    if (results[1].status === "fulfilled") setTimetable(extractList(results[1].value, ["entries", "timetable", "classes", "data"]));
    if (results[2].status === "fulfilled") setRequests(extractList(results[2].value, ["requests", "items", "data"]));
    setLoading(false);
  }, [date]);

  useEffect(() => { load(); }, [load]);

  const cards = [
    { label: "Today's Classes", value: dashboard?.today_classes ?? dashboard?.classes_today_count, icon: CalendarDays, tone: "blue", onClick: () => navigate("/timetable") },
    { label: "Pending Requests", value: dashboard?.pending_requests ?? requests.length, icon: Clock3, tone: "amber", onClick: () => navigate("/inbox?status=pending") },
    { label: "Accepted Requests", value: dashboard?.accepted_requests, icon: CheckCircle2, tone: "green", onClick: () => navigate("/inbox?status=accepted") },
    { label: "Missed Hours", value: dashboard?.missed_hours ?? dashboard?.pending_missed_hours, suffix: " hrs", icon: AlertTriangle, tone: "red", onClick: () => navigate("/faculty/compensation") },
    { label: "Pending Compensation", value: dashboard?.pending_compensation_hours, suffix: " hrs", icon: GraduationCap, tone: "indigo", onClick: () => navigate("/faculty/compensation") },
  ];

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader title="Faculty Dashboard" description="Live timetable, substitution, absence, and compensation data." />
        {error && <AlertBanner variant="warning" title="Data availability" message={error} className="mb-6" />}
        {loading ? <LoadingState label="Loading faculty overview..." /> : (
          <>
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {cards.map((card) => <MetricCard key={card.label} {...card} />)}
            </section>
            <div className="mt-6">
              <TimetableView title="My Personal Timetable" subtitle="Current authorized schedule" entries={timetable} date={date} onDateChange={setDate} emptyTitle="No classes scheduled" emptyDescription="No timetable entries were returned." />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
