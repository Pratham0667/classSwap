import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import { getMyAbsences, getMyAffectedClasses } from "../../services/absenceService.js";
import { extractList, firstDateValue, formatTimeRange } from "../../utils/dataHelpers.js";

export default function AffectedClassesPage() {
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [affectedClasses, setAffectedClasses] = useState([]);
  const [absences, setAbsences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = { date: dateFilter, status: statusFilter };
    const [classesRes, absencesRes] = await Promise.allSettled([
      getMyAffectedClasses(params),
      getMyAbsences(params),
    ]);

    if (classesRes.status === "rejected" && absencesRes.status === "rejected") {
      setError(classesRes.reason?.message || "Unable to load affected classes from the backend.");
    } else if (classesRes.status === "rejected" || absencesRes.status === "rejected") {
      setError("Some absence or coverage details could not be loaded.");
    }

    if (classesRes.status === "fulfilled") {
      setAffectedClasses(extractList(classesRes.value, ["affected_classes", "classes", "entries", "data"]));
    }
    if (absencesRes.status === "fulfilled") {
      setAbsences(extractList(absencesRes.value, ["absences", "items", "data"]));
    }
    setLoading(false);
  }, [dateFilter, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader
          title="Affected Classes"
          description="Review classes impacted by your submitted absences and their actual coverage status."
          action={
            <div className="flex flex-wrap gap-2">
              <Link
                to="/absence"
                className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Submit Absence
              </Link>
              <button
                type="button"
                onClick={loadData}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
              >
                <RefreshCw size={16} aria-hidden="true" /> Refresh
              </button>
            </div>
          }
        />

        <div className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Date
            <input
              type="date"
              value={dateFilter}
              onChange={(event) => setDateFilter(event.target.value)}
              className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal normal-case text-slate-800"
            />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Coverage Status
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="mt-1 block min-w-44 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal normal-case text-slate-800"
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="awaiting_substitute">Awaiting Substitute</option>
              <option value="approved">Approved / Covered</option>
              <option value="unassigned">Unassigned</option>
            </select>
          </label>
          {(dateFilter || statusFilter) && (
            <button
              type="button"
              onClick={() => {
                setDateFilter("");
                setStatusFilter("");
              }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Clear filters
            </button>
          )}
        </div>

        <AlertBanner
          variant="info"
          title="Coverage status notice"
          message="Coverage and adjustment statuses reflect the actual backend state. A substitute is only marked assigned when confirmed and approved."
          className="mb-6"
        />

        {error && <AlertBanner variant="warning" title="Data availability" message={error} className="mb-6" />}

        {loading ? (
          <LoadingState label="Loading affected classes..." />
        ) : (
          <div className="space-y-6">
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="font-semibold text-slate-900">Classes Affected by Your Absences</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Period, subject, section, classroom, original faculty, and current adjustment status
                </p>
              </div>
              {affectedClasses.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        {["Date", "Period", "Subject", "Section", "Classroom", "Original Faculty", "Coverage Status"].map(
                          (heading) => (
                            <th key={heading} className="px-4 py-3">
                              {heading}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {affectedClasses.map((entry, index) => {
                        const coverageStatus =
                          entry.adjustment_status ?? entry.coverage_status ?? entry.status ?? "pending";
                        return (
                          <tr key={entry.id ?? index} className="hover:bg-slate-50">
                            <td className="px-4 py-3 text-slate-700">{firstDateValue(entry) || "—"}</td>
                            <td className="px-4 py-3">
                              <span className="font-medium text-slate-900">
                                Period {entry.period ?? entry.period_number ?? "—"}
                              </span>
                              <span className="block text-xs text-slate-500">{formatTimeRange(entry)}</span>
                            </td>
                            <td className="px-4 py-3 font-medium text-slate-900">
                              {entry.subject_name ?? entry.subject ?? "—"}
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              {entry.section_name ?? entry.section ?? "—"}
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              {entry.classroom ?? entry.room ?? "—"}
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              {entry.original_faculty ?? entry.faculty_name ?? "—"}
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge status={coverageStatus} />
                              {entry.substitute_faculty && (
                                <span className="mt-1 block text-xs text-slate-500">
                                  Substitute: {entry.substitute_faculty}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-5">
                  <EmptyState
                    title="No affected classes"
                    description="No affected classes were returned for your submitted absences."
                  />
                </div>
              )}
            </section>

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="font-semibold text-slate-900">Submitted Absence Records</h2>
              </div>
              {absences.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        {["Date", "Type", "Duration / Window", "Reason", "Status"].map((heading) => (
                          <th key={heading} className="px-4 py-3">
                            {heading}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {absences.map((item, index) => (
                        <tr key={item.id ?? index} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-medium text-slate-800">{firstDateValue(item) || "—"}</td>
                          <td className="px-4 py-3">
                            <StatusBadge
                              status={item.is_emergency || item.type === "emergency" ? "emergency" : "scheduled"}
                              label={item.is_emergency || item.type === "emergency" ? "Emergency" : "Regular"}
                            />
                          </td>
                          <td className="px-4 py-3 text-slate-700">
                            {item.duration ?? formatTimeRange(item)}
                          </td>
                          <td className="px-4 py-3 text-slate-600">{item.reason ?? "—"}</td>
                          <td className="px-4 py-3">
                            <StatusBadge status={item.status ?? "pending"} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-5">
                  <EmptyState
                    title="No absence submissions"
                    description="Your regular and emergency absence submissions will appear here."
                  />
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
