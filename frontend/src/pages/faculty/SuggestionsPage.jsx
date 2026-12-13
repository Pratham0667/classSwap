import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, CheckCircle2, ShieldAlert } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getAbsenceSuggestions, getMyAbsences } from "../../services/absenceService.js";
import { getSubstitutionRequests, selectSubstituteSuggestion } from "../../services/requestService.js";
import { extractList, toLocalDateKey } from "../../utils/dataHelpers.js";

const ACTIVE_STATUSES = new Set(["pending", "accepted", "approved"]);

export default function SuggestionsPage() {
  const { user } = useAuth();
  const [date, setDate] = useState(toLocalDateKey());
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [absenceData, requestData] = await Promise.all([
        getMyAbsences({ date }),
        getSubstitutionRequests(),
      ]);
      const absences = extractList(absenceData, ["absences", "items", "data"]);
      const requestRows = extractList(requestData, ["requests", "items", "data"]);
      const results = await Promise.allSettled(absences.map(async (absence) => {
        const [suggestionsData, requests] = await Promise.all([
          getAbsenceSuggestions(absence.id),
          requestRows.filter((request) =>
            Number(request.absence_id) === Number(absence.id)
            && Number(request.original_faculty_id) === Number(user?.id),
          ),
        ]);
        const hasActiveRequest = requests.some((request) => ACTIVE_STATUSES.has(request.status));
        return {
          absence,
          requests,
          candidates: hasActiveRequest
            ? []
            : extractList(suggestionsData, ["suggestions", "items", "data"]),
        };
      }));
      const rejected = results.find((result) => result.status === "rejected");
      if (rejected) setError(rejected.reason?.message || "Some absence suggestions could not be loaded.");
      setItems(results.filter((result) => result.status === "fulfilled").map((result) => result.value));
    } catch (loadError) {
      setItems([]);
      setError(loadError.message || "Unable to load your absence suggestions.");
    } finally {
      setLoading(false);
    }
  }, [date, user?.id]);

  useEffect(() => {
    setMessage("");
    load();
  }, [load]);

  useEffect(() => {
    if (!message) return undefined;
    const timeout = window.setTimeout(() => setMessage(""), 7000);
    return () => window.clearTimeout(timeout);
  }, [message]);

  async function choose(absence, candidate) {
    setBusyId(absence.id);
    setError("");
    setMessage("");
    try {
      await selectSubstituteSuggestion(candidate.faculty_id, { absence_id: absence.id });
      setMessage(`${candidate.name} was requested for ${absence.subject_name ?? "the absent class"}, period ${absence.period}.`);
      await load();
    } catch (selectionError) {
      setError(selectionError.message || "The substitute request could not be created.");
    } finally {
      setBusyId(null);
    }
  }

  const visibleItems = items.filter((item) => item.requests.length || item.candidates.length);

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader title="Substitute Suggestions" description="Review backend-ranked candidates and see the request already sent for each class." />
        <div className="mb-5 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Absence date
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal normal-case text-slate-800" />
          </label>
        </div>
        {error && <AlertBanner variant="warning" title="Suggestions unavailable" message={error} onRetry={load} className="mb-4" />}
        {message && <AlertBanner variant="success" title="Request sent" message={message} className="mb-4"><Link to="/inbox?status=all" className="mt-2 inline-block font-semibold underline">View request history</Link></AlertBanner>}
        {loading ? <LoadingState label="Loading absence suggestions..." /> : visibleItems.length ? (
          <div className="space-y-5">
            {visibleItems.map(({ absence, candidates, requests }) => {
              const hasActiveRequest = requests.some((request) => ACTIVE_STATUSES.has(request.status));
              return (
                <section key={absence.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="font-semibold text-slate-900">{absence.subject_name ?? "Absent class"} · Period {absence.period}</h2>
                      <p className="mt-1 flex items-center gap-1 text-xs text-slate-500"><CalendarDays size={13} /> {absence.date} · {absence.section_name ?? "Section not provided"}</p>
                    </div>
                    <span className="text-xs text-slate-500">Absence #{absence.id}</span>
                  </div>

                  {requests.length > 0 && (
                    <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50/60 p-4">
                      <h3 className="text-sm font-semibold text-slate-800">Substitute request history</h3>
                      <div className="mt-3 space-y-2">
                        {requests.map((request) => (
                          <div key={request.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-sm">
                            <span><strong>{request.candidate_faculty ?? "Selected faculty"}</strong>{request.responded_at ? ` · updated ${new Date(request.responded_at).toLocaleString()}` : " · awaiting response"}</span>
                            <StatusBadge status={request.status} />
                          </div>
                        ))}
                      </div>
                      {hasActiveRequest && <p className="mt-3 text-xs text-slate-600">This class already has an active substitute request. You can follow its response in <Link to="/inbox?status=all" className="font-semibold text-indigo-700 underline">Request History</Link>.</p>}
                    </div>
                  )}

                  {candidates.length > 0 && <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{candidates.map((candidate) => <article key={candidate.faculty_id} className="rounded-lg border border-slate-200 p-4"><div className="flex items-start justify-between gap-2"><h3 className="font-semibold text-slate-900">{candidate.name}</h3><span className="rounded-full bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700">{Number(candidate.score ?? 0).toFixed(2)}</span></div><p className="mt-2 text-sm text-slate-600">{candidate.reason}</p><button type="button" onClick={() => choose(absence, candidate)} disabled={busyId !== null} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"><CheckCircle2 size={15} /> Request this substitute</button></article>)}</div>}
                  {!hasActiveRequest && candidates.length === 0 && <p className="mt-3 text-sm text-slate-500">No additional eligible substitutes are available for this class.</p>}
                </section>
              );
            })}
          </div>
        ) : items.length ? <EmptyState icon={ShieldAlert} title="No eligible substitutes" description="The backend returned no eligible candidates for the submitted absences on this date." /> : <EmptyState icon={ShieldAlert} title="No absences for this date" description="Submit an absence first. Suggestions are calculated against each saved absence and its timetable slot." />}
      </div>
    </div>
  );
}
