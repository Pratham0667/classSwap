import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, CheckCircle2, Clock3, Download, FileChartColumn, GraduationCap, RefreshCw, XCircle } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import MetricCard from "../../components/dashboard/MetricCard.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getDeanReports } from "../../services/deanService.js";
import { getAuthorizedDepartments } from "../../services/departmentService.js";
import {
  getAdjustmentHistoryReport,
  getReports,
  getRoomUtilizationReport,
  getWorkloadReport,
} from "../../services/reportsService.js";
import { extractList, firstDateValue, metricValue, toLocalDateKey } from "../../utils/dataHelpers.js";
import { getTimetable } from "../../services/timetableService.js";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function ReportsPage() {
  const { user, selectedDepartment } = useAuth();
  const isDean = user?.role === "dean";
  const isFaculty = user?.role === "faculty";
  const isHod = user?.role === "hod";
  const isSuperAdmin = user?.role === "super_admin";

  const [departmentId, setDepartmentId] = useState(
    selectedDepartment?.id ?? selectedDepartment?.department_id ?? "",
  );
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [departments, setDepartments] = useState([]);
  const [summary, setSummary] = useState(null);
  const [workload, setWorkload] = useState([]);
  const [adjustments, setAdjustments] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError("");

    const params = {
      department_id: !isFaculty && departmentId ? departmentId : undefined,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
      scope: isFaculty ? "me" : undefined,
    };

    const scopeRooms = isHod || isFaculty || (Boolean(departmentId) && (isDean || isSuperAdmin));
    const roomScheduleDates = (() => {
      const monday = new Date();
      monday.setHours(12, 0, 0, 0);
      monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
      return Array.from({ length: 6 }, (_, index) => {
        const day = new Date(monday);
        day.setDate(monday.getDate() + index);
        return toLocalDateKey(day);
      });
    })();
    const roomScheduleRequest = scopeRooms
      ? Promise.all(roomScheduleDates.map((date) => getTimetable(`?${new URLSearchParams({ date, ...((isDean || isSuperAdmin) && departmentId ? { department_id: departmentId } : {}) })}`)))
      : Promise.resolve(null);

    const requests = [
      isDean ? getDeanReports(params) : getReports(params),
      getWorkloadReport(params),
      getAdjustmentHistoryReport(params),
      getRoomUtilizationReport(params),
      !isFaculty ? getAuthorizedDepartments() : Promise.resolve(null),
      roomScheduleRequest,
    ];

    const results = await Promise.allSettled(requests);
    const [sumRes, workRes, adjRes, roomRes, deptRes, roomScheduleRes] = results;

    const failures = results.filter((res) => res.status === "rejected");
    if (failures.length === results.length) {
      setError(failures[0].reason?.message || "Reports data could not be loaded.");
    } else if (failures.length) {
      setError("Some report sections are unavailable from the backend. Returned metrics are displayed below.");
    }

    if (sumRes.status === "fulfilled") setSummary(sumRes.value);
    if (workRes.status === "fulfilled") setWorkload(extractList(workRes.value, ["workload", "faculty", "items", "data"]));
    if (adjRes.status === "fulfilled") setAdjustments(extractList(adjRes.value, ["adjustments", "history", "items", "data"]));
    if (roomRes.status === "fulfilled") {
      const allRooms = extractList(roomRes.value, ["rooms", "utilization", "items", "data"]);
      if (!scopeRooms) {
        setRooms(allRooms);
      } else if (roomScheduleRes.status === "fulfilled") {
        const scheduledRoomNames = new Set(roomScheduleRes.value.flatMap((day) =>
          extractList(day, ["entries", "timetable", "classes", "data"])
            .map((entry) => String(entry.classroom ?? entry.room ?? entry.room_name ?? "").trim().toLowerCase())
            .filter(Boolean),
        ));
        setRooms(allRooms.filter((room) => scheduledRoomNames.has(String(room.name ?? room.classroom ?? "").trim().toLowerCase())));
      } else {
        setRooms([]);
      }
    }
    if (deptRes?.status === "fulfilled" && deptRes.value) {
      setDepartments(extractList(deptRes.value, ["departments", "items", "data"]));
    }

    setLoading(false);
  }, [departmentId, endDate, isDean, isFaculty, isHod, isSuperAdmin, startDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const cards = [
    {
      label: "Faculty Absences",
      value: metricValue(summary, ["faculty_absences", "absence_count", "total_absences"]),
      icon: CalendarDays,
      tone: "amber",
    },
    {
      label: "Approved Adjustments",
      value: metricValue(summary, ["approved_adjustments", "adjustment_count"]),
      icon: CheckCircle2,
      tone: "green",
    },
    {
      label: "Compensated Hours",
      value: metricValue(summary, ["compensated_hours"]),
      suffix: " hrs",
      icon: GraduationCap,
      tone: "blue",
    },
    {
      label: "Pending Compensation",
      value: metricValue(summary, ["pending_compensation_hours", "pending_compensation"]),
      suffix: " hrs",
      icon: Clock3,
      tone: "indigo",
    },
    {
      label: "Outstanding Missed",
      value: metricValue(summary, ["outstanding_missed_classes", "missed_classes"]),
      icon: FileChartColumn,
      tone: "red",
    },
    {
      label: "Rejected / Declined",
      value: metricValue(summary, ["rejected_requests", "declined_requests"]),
      icon: XCircle,
      tone: "red",
    },
  ];

  const deptAbsences = useMemo(
    () => extractList(summary?.department_absences ?? summary?.department_wise ?? summary?.departments, ["departments"]),
    [summary],
  );

  const acceptedCount = Number(metricValue(summary, ["accepted_requests", "approved_adjustments"], 0) || 0);
  const declinedCount = Number(metricValue(summary, ["declined_requests", "rejected_requests"], 0) || 0);
  const pendingCount = Number(metricValue(summary, ["pending_requests"], 0) || 0);
  const totalReqChart = acceptedCount + declinedCount + pendingCount;
  const chartSegments = [
    { label: "Approved / Accepted", value: acceptedCount, color: "#16a34a" },
    { label: "Declined / Rejected", value: declinedCount, color: "#dc2626" },
    { label: "Pending", value: pendingCount, color: "#2563eb" },
  ];

  const exportUrl = summary?.export_url ?? null;
  const reportMonth = (startDate || toLocalDateKey()).slice(0, 7);
  const monthlyCsvUrl = API_BASE_URL
    ? `${API_BASE_URL}/reports/monthly?${new URLSearchParams({ month: reportMonth, ...(departmentId ? { department: departmentId } : {}) })}`
    : "";

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader
          title="Reports & Analytics"
          description={
            isFaculty
              ? "Your personal absence, substitution, and compensation metrics"
              : isDean
                ? "College-wide operational analytics, workload, and timetable adjustments"
                : "Department-level operational reports, workload, and substitution activity"
          }
          action={
            <div className="flex flex-wrap gap-2">
              {exportUrl && (
                <a
                  href={exportUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  <Download size={16} aria-hidden="true" /> Export Report
                </a>
              )}
              {!isFaculty && monthlyCsvUrl && (
                <a
                  href={monthlyCsvUrl}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download size={16} aria-hidden="true" /> Download monthly CSV
                </a>
              )}
              <button
                type="button"
                onClick={loadReports}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
              >
                <RefreshCw size={16} aria-hidden="true" /> Refresh
              </button>
            </div>
          }
        />

        <div className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          {!isFaculty && !isHod && (
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Department
              <select
                value={departmentId}
                onChange={(event) => setDepartmentId(event.target.value)}
                className="mt-1 block min-w-52 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal normal-case text-slate-800"
              >
                <option value="">{isDean ? "All Departments" : "Authorised Departments"}</option>
                {departments.map((dept) => (
                  <option key={dept.id ?? dept.department_id} value={dept.id ?? dept.department_id}>
                    {dept.name ?? dept.department_name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            From
            <input
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal normal-case text-slate-800"
            />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            To
            <input
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal normal-case text-slate-800"
            />
          </label>
        </div>

        {error && (
          <AlertBanner variant="warning" title="Report availability" message={error} onRetry={loadReports} className="mb-6" />
        )}

        {loading ? (
          <LoadingState label="Generating operational reports..." />
        ) : (
          <div className="space-y-6">
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6" aria-label="Report summary metrics">
              {cards.map((card) => (
                <MetricCard key={card.label} {...card} />
              ))}
            </section>

            <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="font-semibold text-slate-900">Request Acceptance &amp; Rejection</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {totalReqChart ? `${totalReqChart} total request records` : "No request breakdown returned"}
                </p>
                {totalReqChart ? (
                  <div className="mt-5 flex flex-wrap items-center gap-6">
                    <div
                      className="relative h-36 w-36 shrink-0 rounded-full"
                      style={{
                        background: `conic-gradient(${chartSegments
                          .map((seg, idx) => {
                            const prior = chartSegments.slice(0, idx).reduce((sum, item) => sum + item.value, 0);
                            const start = (prior / totalReqChart) * 100;
                            const end = ((prior + seg.value) / totalReqChart) * 100;
                            return `${seg.color} ${start}% ${end}%`;
                          })
                          .join(", ")})`,
                      }}
                    >
                      <div className="absolute inset-5 rounded-full bg-white" />
                    </div>
                    <div className="space-y-2.5 text-sm">
                      {chartSegments.map((seg) => (
                        <div key={seg.label} className="flex items-center justify-between gap-6 text-slate-600">
                          <span className="flex items-center gap-2">
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: seg.color }} />
                            {seg.label}
                          </span>
                          <strong className="text-slate-900">{seg.value}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="mt-4">
                    <EmptyState title="No chart data" description="No request breakdown metrics were returned." />
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="font-semibold text-slate-900">Department-Wise Absences</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Based on report totals
                </p>
                {deptAbsences.length ? (
                  <div className="mt-5 space-y-4">
                    {deptAbsences.map((item, idx) => {
                      const val = Number(item.absences ?? item.count ?? item.total ?? 0);
                      const max = Math.max(
                        ...deptAbsences.map((entry) => Number(entry.absences ?? entry.count ?? entry.total ?? 0)),
                        1,
                      );
                      return (
                        <div key={item.id ?? item.name ?? idx}>
                          <div className="mb-1 flex justify-between text-xs text-slate-600">
                            <span>{item.name ?? item.department_name ?? "Department"}</span>
                            <strong>{val}</strong>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full rounded-full bg-blue-600" style={{ width: `${(val / max) * 100}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-4">
                    <EmptyState title="No department absence breakdown" description="No department absence data was returned." />
                  </div>
                )}
              </div>
            </section>

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="font-semibold text-slate-900">Faculty Workload &amp; Compensation</h2>
              </div>
              {workload.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        {["Faculty", "Department", "Assigned Hrs", "Substitutions", "Missed Hrs", "Pending Comp.", "Compensated"].map(
                          (h) => (
                            <th key={h} className="px-4 py-3">
                              {h}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {workload.map((row, idx) => (
                        <tr key={row.id ?? idx} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-medium text-slate-900">{row.faculty_name ?? row.name ?? "—"}</td>
                          <td className="px-4 py-3 text-slate-600">{row.department_name ?? row.department ?? "—"}</td>
                          <td className="px-4 py-3">{row.assigned_hours ?? "—"}</td>
                          <td className="px-4 py-3">{row.substitution_hours ?? row.substitutions ?? "—"}</td>
                          <td className="px-4 py-3">{row.missed_hours ?? "—"}</td>
                          <td className="px-4 py-3">{row.pending_compensation_hours ?? "—"}</td>
                          <td className="px-4 py-3">{row.compensated_hours ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-5">
                  <EmptyState title="No workload report data" description="No faculty workload records are available for this report." />
                </div>
              )}
            </section>

            <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-4">
                  <h2 className="font-semibold text-slate-900">Timetable Adjustment History</h2>
                </div>
                {adjustments.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[540px] text-left text-sm">
                      <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          {["Date", "Subject", "Section", "Substitute", "Status"].map((h) => (
                            <th key={h} className="px-4 py-3">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {adjustments.map((item, idx) => (
                          <tr key={item.id ?? idx} className="hover:bg-slate-50">
                            <td className="px-4 py-3">{firstDateValue(item) || "—"}</td>
                            <td className="px-4 py-3 font-medium text-slate-900">{item.subject_name ?? item.subject ?? "—"}</td>
                            <td className="px-4 py-3">{item.section_name ?? item.section ?? "—"}</td>
                            <td className="px-4 py-3">{item.substitute_faculty ?? item.faculty_name ?? "—"}</td>
                            <td className="px-4 py-3">
                              <StatusBadge status={item.status ?? "approved"} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-5">
                    <EmptyState title="No adjustment history" description="No date-specific timetable adjustments were returned." />
                  </div>
                )}
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-4">
                  <h2 className="font-semibold text-slate-900">{isHod ? "Department Room Utilisation" : isFaculty ? "My Scheduled Rooms" : "Room Utilisation"}</h2>
                </div>
                {rooms.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[460px] text-left text-sm">
                      <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          {["Room", "Building", "Scheduled Periods", "Utilisation"].map((h) => (
                            <th key={h} className="px-4 py-3">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rooms.map((room, idx) => (
                          <tr key={room.id ?? idx} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-medium text-slate-900">{room.classroom ?? room.name ?? "—"}</td>
                            <td className="px-4 py-3 text-slate-600">{room.building ?? room.location ?? "—"}</td>
                            <td className="px-4 py-3">{room.scheduled_periods ?? room.periods ?? "—"}</td>
                            <td className="px-4 py-3">{room.utilization_percent != null ? `${room.utilization_percent}%` : "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-5">
                    <EmptyState title="No room utilisation data" description="No room utilisation records are available for this report." />
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
