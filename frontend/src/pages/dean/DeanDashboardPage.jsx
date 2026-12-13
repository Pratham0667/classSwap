import { createElement } from "react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Users, CalendarDays, TrendingUp, Clock3, GraduationCap } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import { getDeanDashboard } from "../../services/deanService.js";
import { toLocalDateKey } from "../../utils/dataHelpers.js";
import { useAuth } from "../../context/AuthContext.jsx";

export default function DeanDashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [date, setDate] = useState(toLocalDateKey());
  const [departmentId, setDepartmentId] = useState("");
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setDashboard(await getDeanDashboard({ date, department: departmentId || undefined }));
    } catch (loadError) {
      setError(loadError.message || "Unable to load Dean dashboard data.");
    } finally {
      setLoading(false);
    }
  }, [date, departmentId]);

  useEffect(() => { load(); }, [load]);

  const cards = [
    { label: "Departments", value: dashboard?.total_departments, icon: Building2, tone: "blue", to: "/department/select" },
    { label: "Faculty", value: dashboard?.total_faculty, icon: Users, tone: "indigo", to: "/reports" },
    { label: "Today's Absences", value: dashboard?.today_absences, icon: CalendarDays, tone: "amber", to: "/reports" },
    { label: "Substitution Requests", value: dashboard?.total_substitution_requests, icon: TrendingUp, tone: "violet", to: "/inbox" },
    { label: "Pending Requests", value: dashboard?.pending_requests, icon: Clock3, tone: "red", to: "/inbox" },
    { label: "Pending Compensation", value: dashboard?.pending_compensation_hours, suffix: " hrs", icon: GraduationCap, tone: "green", to: "/reports" },
  ];

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader title={user?.role === "super_admin" ? "System Overview" : "Dean Dashboard"} description="Live college-wide timetable and substitution overview from the backend." />
        <div className="mb-6 flex gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Department
            <select value={departmentId} onChange={(event) => setDepartmentId(event.target.value)} className="mt-1 block min-w-52 rounded-lg border border-slate-300 px-3 py-2 text-sm normal-case">
              <option value="">All Departments</option>
              {(dashboard?.departments ?? []).map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Date
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm normal-case" />
          </label>
        </div>
        {error && <AlertBanner variant="warning" title="Data availability" message={error} className="mb-6" />}
        {loading ? <LoadingState label="Loading college overview..." /> : (
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {cards.map((card) => (
              <button key={card.label} type="button" onClick={() => navigate(card.to)} className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm">
                <div className="flex justify-between"><div><p className="text-sm text-slate-500">{card.label}</p><p className="mt-3 text-2xl font-bold">{card.value == null ? "—" : `${Number(card.value).toLocaleString()}${card.suffix ?? ""}`}</p></div>{createElement(card.icon, { className: "text-blue-600" })}</div>
              </button>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
