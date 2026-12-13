import { useCallback, useEffect, useState } from "react";
import { CalendarClock, CheckCircle2, Clock3, GraduationCap, RefreshCw } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import MetricCard from "../../components/dashboard/MetricCard.jsx";
import { getFacultyCompensation, getFacultyMissedHours } from "../../services/facultyService.js";
import { extractList, firstDateValue, metricValue } from "../../utils/dataHelpers.js";

export default function CompensationPage() {
  const [missedData, setMissedData] = useState(null);
  const [compData, setCompData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    const [missedRes, compRes] = await Promise.allSettled([
      getFacultyMissedHours(),
      getFacultyCompensation(),
    ]);

    if (missedRes.status === "rejected" && compRes.status === "rejected") {
      setError(missedRes.reason?.message || "Unable to load missed-hour and compensation details.");
    } else if (missedRes.status === "rejected" || compRes.status === "rejected") {
      setError("Some missed-hour or compensation data could not be loaded.");
    }

    if (missedRes.status === "fulfilled") setMissedData(missedRes.value);
    if (compRes.status === "fulfilled") setCompData(compRes.value);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const missedRecords = extractList(missedData, ["records", "missed_classes", "items", "data"]);
  const compRecords = extractList(compData, ["compensations", "adjustments", "records", "items", "data"]);

  const cards = [
    {
      label: "Total Missed Hours",
      value: metricValue(missedData, ["total_missed_hours", "missed_hours"]),
      suffix: " hrs",
      icon: CalendarClock,
      tone: "red",
    },
    {
      label: "Pending Missed Hours",
      value: metricValue(missedData, ["pending_missed_hours", "outstanding_missed_hours"]),
      suffix: " hrs",
      icon: Clock3,
      tone: "amber",
    },
    {
      label: "Compensated Hours",
      value: metricValue(missedData ?? compData, ["compensated_hours"]),
      suffix: " hrs",
      icon: CheckCircle2,
      tone: "green",
    },
    {
      label: "Pending Compensation",
      value: metricValue(compData, ["pending_compensation_hours", "pending_compensation"]),
      suffix: " hrs",
      icon: GraduationCap,
      tone: "indigo",
    },
    {
      label: "Completed Compensation",
      value: metricValue(compData, ["completed_compensation_hours", "completed_hours"]),
      suffix: " hrs",
      icon: CheckCircle2,
      tone: "blue",
    },
  ];

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader
          title="Missed Hours & Compensation"
          description="Track your individual missed hours and linked compensation classes."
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

        <AlertBanner
          variant="info"
          title="Compensation verification rule"
          message="A missed class remains pending until the compensation class is actually completed and verified. Scheduled or approved adjustments are not counted as compensated until completion is verified."
          className="mb-6"
        />

        {error && <AlertBanner variant="warning" title="Data availability" message={error} className="mb-6" />}

        {loading ? (
          <LoadingState label="Loading missed-hour and compensation details..." />
        ) : (
          <div className="space-y-6">
            <section
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5"
              aria-label="Missed hours and compensation metrics"
            >
              {cards.map((card) => (
                <MetricCard key={card.label} {...card} />
              ))}
            </section>

            <section id="missed-hours" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="font-semibold text-slate-900">Missed Class Records</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Your individual missed classes and their verification status
                </p>
              </div>
              {missedRecords.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        {["Missed Date", "Period", "Subject", "Section", "Hours", "Linked Compensation", "Status"].map(
                          (heading) => (
                            <th key={heading} className="px-4 py-3">
                              {heading}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {missedRecords.map((item, index) => {
                        const verified = Boolean(item.is_verified || item.completed || item.status === "compensated");
                        const status = verified ? "compensated" : item.status ?? "pending";
                        return (
                          <tr key={item.id ?? index} className="hover:bg-slate-50">
                            <td className="px-4 py-3 text-slate-800">{firstDateValue(item) || "—"}</td>
                            <td className="px-4 py-3">Period {item.period ?? item.period_number ?? "—"}</td>
                            <td className="px-4 py-3 font-medium text-slate-900">
                              {item.subject_name ?? item.subject ?? "—"}
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              {item.section_name ?? item.section ?? "—"}
                            </td>
                            <td className="px-4 py-3 text-slate-700">{item.hours ?? item.duration_hours ?? 1}</td>
                            <td className="px-4 py-3 text-xs text-slate-600">
                              {item.compensation_date
                                ? `${item.compensation_date} · Period ${item.compensation_period ?? "—"}`
                                : "Not yet scheduled"}
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge status={status} />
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
                    title="No missed class records"
                    description="Missed class records returned by the backend will appear here."
                  />
                </div>
              )}
            </section>

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="font-semibold text-slate-900">Compensation Schedule &amp; Completion</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Each compensation adjustment linked to its original missed class
                </p>
              </div>
              {compRecords.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        {[
                          "Compensation Date & Period",
                          "Subject & Section",
                          "Original Missed Class",
                          "Classroom",
                          "Completion Status",
                        ].map((heading) => (
                          <th key={heading} className="px-4 py-3">
                            {heading}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {compRecords.map((item, index) => {
                        const verifiedCompleted = Boolean(
                          item.verified || item.is_completed || String(item.completion_status ?? item.status).toLowerCase() === "completed",
                        );
                        const statusLabel = verifiedCompleted
                          ? "Completed & Verified"
                          : item.completion_status ?? item.status ?? "Pending Completion";
                        return (
                          <tr key={item.id ?? index} className="hover:bg-slate-50">
                            <td className="px-4 py-3">
                              <span className="font-medium text-slate-900">
                                {item.compensation_date ?? firstDateValue(item) ?? "—"}
                              </span>
                              <span className="block text-xs text-slate-500">
                                Period {item.compensation_period ?? item.period ?? "—"}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span className="font-medium text-slate-900">
                                {item.subject_name ?? item.subject ?? "—"}
                              </span>
                              <span className="block text-xs text-slate-500">
                                Section {item.section_name ?? item.section ?? "—"}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600">
                              {item.original_missed_date ?? item.missed_date ?? "—"}
                              {item.original_period ? ` · Period ${item.original_period}` : ""}
                              {item.original_subject ? ` (${item.original_subject})` : ""}
                            </td>
                            <td className="px-4 py-3 text-slate-700">{item.classroom ?? item.room ?? "—"}</td>
                            <td className="px-4 py-3">
                              <StatusBadge
                                status={verifiedCompleted ? "verified" : "pending"}
                                label={statusLabel}
                              />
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
                    title="No compensation records"
                    description="Scheduled and completed compensation adjustments will appear here."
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
