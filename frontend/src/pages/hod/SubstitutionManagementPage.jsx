import { useCallback, useEffect, useState } from "react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import { getSubstitutionRequests } from "../../services/requestService.js";
import { extractList } from "../../utils/dataHelpers.js";

export default function SubstitutionManagementPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getSubstitutionRequests({});
      setRequests(extractList(data, ["requests", "items", "data"]));
    } catch (loadError) {
      setRequests([]);
      setError(loadError.message || "Unable to load substitution activity.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader title="Substitution Management" description="Live substitution requests and approval status." />
        {error && <AlertBanner variant="warning" title="Data unavailable" message={error} className="mb-6" />}
        {loading ? <LoadingState label="Loading substitutions..." /> : requests.length ? (
          <div className="space-y-3">
            {requests.map((request) => (
              <article key={request.id ?? request.request_id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div><h2 className="font-semibold text-slate-900">{request.subject_name ?? "Substitution request"}</h2><p className="mt-1 text-xs text-slate-500">{request.original_faculty} · {request.scheduled_date} · Period {request.period}</p></div>
                  <StatusBadge status={request.status} />
                </div>
              </article>
            ))}
          </div>
        ) : <EmptyState title="No substitution requests" description="No substitution activity was returned." />}
      </div>
    </div>
  );
}
