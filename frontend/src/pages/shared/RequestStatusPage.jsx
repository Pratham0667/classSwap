import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getSubstitutionRequests } from "../../services/requestService.js";
import { getStudentTimetableChanges } from "../../services/studentService.js";
import { extractList, formatTimeRange } from "../../utils/dataHelpers.js";

const STATUS_OPTIONS = [
  "all",
  "pending",
  "accepted",
  "declined",
  "approved",
  "rejected",
  "expired",
];

export default function RequestStatusPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const focusId = searchParams.get("request_id") || "";

  const [statusFilter, setStatusFilter] = useState("all");
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const isStudent = user?.role === "student";

  const loadStatuses = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = isStudent
        ? await getStudentTimetableChanges()
        : await getSubstitutionRequests({
            status: statusFilter !== "all" ? statusFilter : undefined,
          });
      setRecords(extractList(data, ["requests", "changes", "adjustments", "items", "data"]));
    } catch (err) {
      setRecords([]);
      setError(err.message || "Unable to load request status records.");
    } finally {
      setLoading(false);
    }
  }, [isStudent, statusFilter]);

  useEffect(() => {
    loadStatuses();
  }, [loadStatuses]);

  const visibleRecords = useMemo(() => {
    return records.filter((item) => {
      const id = String(item.id ?? item.request_id ?? "");
      if (focusId && id && id !== focusId) return false;
      const status = String(item.status ?? "pending").toLowerCase();
      if (isStudent && status !== "approved") return false;
      if (!isStudent && statusFilter !== "all" && status !== statusFilter) return false;
      return true;
    });
  }, [records, focusId, isStudent, statusFilter]);

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader
          title={isStudent ? "Approved Update Status" : "Request Result & Status"}
          description={
            isStudent
              ? "Read-only status of approved timetable updates relevant to your section."
              : "Track request workflow progress from pending through faculty response and HOD decision."
          }
          action={
            <button
              type="button"
              onClick={loadStatuses}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
            >
              <RefreshCw size={16} aria-hidden="true" /> Refresh
            </button>
          }
        />

        {!isStudent && (
          <div className="mb-6 flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
            {STATUS_OPTIONS.map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                    active ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {status === "accepted" ? "Accepted (Awaiting Approval)" : status}
                </button>
              );
            })}
          </div>
        )}

        <AlertBanner
          variant="info"
          title="Workflow status accuracy"
          message="Faculty acceptance moves a request to Accepted (awaiting HOD approval). Only HOD approval finalizes a timetable adjustment."
          className="mb-6"
        />

        {error && (
          <AlertBanner variant="warning" title="Data availability" message={error} onRetry={loadStatuses} className="mb-6" />
        )}

        {loading ? (
          <LoadingState label="Loading request status history..." />
        ) : visibleRecords.length ? (
          <div className="space-y-4">
            {visibleRecords.map((item, index) => {
              const status = String(item.status ?? "pending").toLowerCase();
              const history = Array.isArray(item.history) ? item.history : Array.isArray(item.events) ? item.events : [];
              return (
                <article key={item.id ?? item.request_id ?? index} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold text-slate-900">
                          {item.subject_name ?? item.subject ?? "Substitution Request"}
                        </h2>
                        <StatusBadge
                          status={status}
                          label={status === "accepted" ? "Accepted (Awaiting Approval)" : undefined}
                        />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {item.scheduled_date ?? item.date ?? "—"} · Period {item.period ?? item.period_number ?? "—"} (
                        {formatTimeRange(item)}) · Section {item.section_name ?? item.section ?? "—"} · Room{" "}
                        {item.classroom ?? item.room ?? "—"}
                      </p>
                      {(item.original_faculty || item.candidate_faculty) && (
                        <p className="mt-1 text-xs text-slate-600">
                          Requested by <strong>{item.original_faculty ?? "—"}</strong> · Substitute <strong>{item.candidate_faculty ?? "—"}</strong>
                        </p>
                      )}
                    </div>
                    {item.id && <span className="text-xs font-medium text-slate-400">Ref #{item.id}</span>}
                  </div>

                  <dl className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <dt className="text-slate-500">Request Date</dt>
                      <dd className="mt-0.5 font-medium text-slate-800">
                        {item.request_date ?? item.created_at?.slice(0, 10) ?? "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Faculty Response</dt>
                      <dd className="mt-0.5 font-medium text-slate-800">
                        {item.faculty_response ?? (status === "accepted" || status === "approved" ? "Accepted" : status === "declined" ? "Declined" : "Pending")}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">HOD Decision</dt>
                      <dd className="mt-0.5 font-medium text-slate-800">
                        {item.hod_decision ?? (status === "approved" ? "Approved" : status === "rejected" ? "Rejected" : "Pending")}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Timetable Adjustment</dt>
                      <dd className="mt-0.5 font-medium text-slate-800">
                        {item.adjustment_status ?? (status === "approved" ? "Applied for date" : "Not finalized")}
                      </dd>
                    </div>
                  </dl>

                  {history.length > 0 && (
                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Status History</p>
                      <ul className="space-y-1.5 text-xs text-slate-600">
                        {history.map((event, idx) => (
                          <li key={idx} className="flex flex-wrap items-center justify-between gap-2">
                            <span>{event.label ?? event.status ?? event.message}</span>
                            <span className="text-slate-400">{event.timestamp ?? event.date ?? ""}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title="No request status records"
            description="No requests match the selected status filter."
          />
        )}
      </div>
    </div>
  );
}
