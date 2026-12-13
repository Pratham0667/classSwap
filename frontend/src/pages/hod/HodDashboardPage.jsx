import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarDays, Clock3, Users, XCircle, GraduationCap } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import MetricCard from "../../components/dashboard/MetricCard.jsx";
import { getHodDashboard, getHodAbsences, getHodWorkload } from "../../services/hodService.js";
import { extractList, toLocalDateKey } from "../../utils/dataHelpers.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { getLeaveRequests } from "../../services/adminService.js";

export default function HodDashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [date, setDate] = useState(toLocalDateKey());
  const [dashboard, setDashboard] = useState(null);
  const [absences, setAbsences] = useState([]);
  const [workload, setWorkload] = useState([]);
  const [pendingLeaveRequests, setPendingLeaveRequests] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const results = await Promise.allSettled([
      getHodDashboard({ date }),
      getHodAbsences({ date }),
      getHodWorkload(),
      getLeaveRequests({ status: "pending" }),
    ]);
    if (results.every((result) => result.status === "rejected")) {
      setError(results[0].reason?.message || "Unable to load HOD dashboard data.");
    }
    if (results[0].status === "fulfilled") setDashboard(results[0].value);
    if (results[1].status === "fulfilled") setAbsences(extractList(results[1].value, ["absences", "items", "data"]));
    if (results[2].status === "fulfilled") setWorkload(extractList(results[2].value, ["workload", "faculty", "items", "data"]));
    if (results[3].status === "fulfilled") {
      setPendingLeaveRequests(extractList(results[3].value, ["requests", "items", "data"]).filter((request) => request.status === "pending" && request.department === user?.department).length);
    }
    setLoading(false);
  }, [date, user?.department]);

  useEffect(() => { load(); }, [load]);

  const cards = [
    { label: "Department Faculty", value: dashboard?.total_faculty, icon: Users, tone: "indigo", onClick: () => navigate("/hod/faculty") },
    { label: "Today's Absences", value: dashboard?.today_absences, icon: CalendarDays, tone: "amber", onClick: () => navigate("/hod/absence") },
    { label: "Pending Approvals", value: dashboard?.pending_approvals, icon: Clock3, tone: "blue", onClick: () => navigate("/inbox?status=accepted") },
    { label: "Pending Leave Requests", value: pendingLeaveRequests, icon: CalendarDays, tone: "amber", onClick: () => navigate("/leave") },
    { label: "Declined Requests", value: dashboard?.declined_requests, icon: XCircle, tone: "red", onClick: () => navigate("/inbox?status=declined") },
    { label: "Pending Compensation", value: dashboard?.pending_compensation_hours, suffix: " hrs", icon: GraduationCap, tone: "green", onClick: () => navigate("/reports") },
  ];

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader title="HOD Dashboard" description={`Live department overview${user?.department ? ` for ${user.department}` : ""}.`} />
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Date
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm normal-case" />
          </label>
        </div>
        {error && <AlertBanner variant="warning" title="Data availability" message={error} className="mb-6" />}
        {loading ? <LoadingState label="Loading department overview..." /> : (
          <>
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
              {cards.map((card) => <MetricCard key={card.label} {...card} />)}
            </section>
            <section className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="font-semibold text-slate-900">Faculty Absences</h2>
                {absences.length ? <div className="mt-4 space-y-2">{absences.map((item) => <div key={item.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm"><strong>{item.faculty_name}</strong> · {item.subject_name} · Period {item.period}</div>)}</div> : <p className="mt-4 text-sm text-slate-500">No absences returned for this date.</p>}
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="font-semibold text-slate-900">Faculty Workload</h2>
                {workload.length ? <div className="mt-4 space-y-2">{workload.map((item) => <div key={item.id} className="flex justify-between rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm"><span>{item.faculty_name}</span><span>{item.assigned_hours} hrs assigned</span></div>)}</div> : <p className="mt-4 text-sm text-slate-500">No faculty workload data returned.</p>}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
