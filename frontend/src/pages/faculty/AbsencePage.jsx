import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, CheckCircle2, Clock3, MapPin, RefreshCw } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import ConfirmModal from "../../components/common/ConfirmModal.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getFacultyTimetable } from "../../services/facultyService.js";
import { getMyAbsences, submitAbsence } from "../../services/absenceService.js";
import { extractList, formatTimeRange, toLocalDateKey } from "../../utils/dataHelpers.js";

const DURATIONS = ["Forenoon", "Afternoon", "Entire Day"];

function periodsForDuration(entries, duration) {
  return entries
    .map((entry) => Number(entry.period ?? entry.period_no ?? entry.period_number))
    .filter((period) => Number.isInteger(period) && period >= 1 && period <= 7)
    .filter((period) => duration === "Forenoon" ? period <= 3 : duration === "Afternoon" ? period >= 4 : Boolean(duration))
    .filter((period, index, values) => values.indexOf(period) === index)
    .sort((a, b) => a - b);
}

export default function AbsencePage() {
  const { user } = useAuth();
  const [date, setDate] = useState(toLocalDateKey());
  const [duration, setDuration] = useState("");
  const [reason, setReason] = useState("");
  const [entries, setEntries] = useState([]);
  const [existingAbsences, setExistingAbsences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const loadTimetable = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [data, absenceData] = await Promise.all([getFacultyTimetable({ date }), getMyAbsences({ date })]);
      setEntries(extractList(data, ["entries", "timetable", "classes", "data"]));
      setExistingAbsences(extractList(absenceData, ["absences", "items", "data"]));
    } catch (loadError) {
      setEntries([]);
      setExistingAbsences([]);
      setError(loadError.message || "Unable to load your timetable.");
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => { loadTimetable(); }, [loadTimetable]);

  const availableEntries = useMemo(() => {
    const alreadyReported = new Set(existingAbsences.map((absence) => Number(absence.period ?? absence.period_no ?? absence.period_number)));
    return entries.filter((entry) => !alreadyReported.has(Number(entry.period ?? entry.period_no ?? entry.period_number)));
  }, [entries, existingAbsences]);
  const periods = useMemo(() => periodsForDuration(availableEntries, duration), [availableEntries, duration]);
  const affectedClasses = useMemo(() => {
    const allowed = new Set(periods);
    return availableEntries.filter((entry) => allowed.has(Number(entry.period ?? entry.period_no ?? entry.period_number)));
  }, [availableEntries, periods]);

  async function submit() {
    if (!date || !duration || !reason.trim() || periods.length === 0 || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const created = await submitAbsence({ date, periods, reason: reason.trim() });
      const count = Array.isArray(created) ? created.length : periods.length;
      setFeedback({ variant: "success", message: `${count} class absence${count === 1 ? "" : "s"} submitted for HOD review.` });
      setReason("");
      setDuration("");
      setConfirmOpen(false);
      await loadTimetable();
    } catch (submitError) {
      setFeedback({ variant: "error", message: submitError.message || "The absence could not be submitted." });
      setConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader
          title="Submit Planned Absence"
          description={`Submitting as ${user?.name ?? user?.email ?? "the signed-in faculty member"}. Classes come from your live backend timetable.`}
          action={<Link to="/absence/emergency" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100">Emergency Absence</Link>}
        />

        {feedback && <AlertBanner variant={feedback.variant} message={feedback.message} className="mb-5" />}
        {error && <AlertBanner variant="warning" title="Timetable unavailable" message={error} className="mb-5" onRetry={loadTimetable} />}

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(280px,0.75fr)_minmax(0,1.25fr)]">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">Absence details</h2>
            <div className="mt-5 space-y-4">
              <label className="block text-sm font-medium text-slate-700" htmlFor="absence-date">
                Date
                <input id="absence-date" type="date" required value={date} onChange={(event) => { setDate(event.target.value); setFeedback(null); }} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="block text-sm font-medium text-slate-700" htmlFor="absence-duration">
                Duration
                <select id="absence-duration" required value={duration} onChange={(event) => setDuration(event.target.value)} className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                  <option value="">Select duration</option>
                  {DURATIONS.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <label className="block text-sm font-medium text-slate-700" htmlFor="absence-reason">
                Reason
                <textarea id="absence-reason" required maxLength={255} rows={4} value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Reason for your absence" />
              </label>
            </div>
            <button type="button" disabled={loading || submitting || !date || !duration || !reason.trim() || periods.length === 0} onClick={() => setConfirmOpen(true)} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-50">
              <CheckCircle2 size={16} /> Review &amp; Submit
            </button>
            {!loading && duration && periods.length === 0 && <p className="mt-2 text-sm text-amber-700">No available classes match that date and duration. They may already have been submitted as absences.</p>}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div><h2 className="font-semibold text-slate-900">Affected classes</h2><p className="mt-1 text-xs text-slate-500">{date || "Choose a date"}{duration ? ` · ${duration}` : ""}</p></div>
              <button type="button" onClick={loadTimetable} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 disabled:opacity-50"><RefreshCw size={15} /> Refresh</button>
            </div>
            <div className="p-5">
              {loading ? <LoadingState label="Loading your timetable..." /> : !duration ? <EmptyState title="Choose a duration" description="Your scheduled classes will be loaded from the backend for this date." /> : affectedClasses.length ? (
                <div className="space-y-3">{affectedClasses.map((entry) => <article key={entry.id ?? entry.timetable_entry_id} className="rounded-lg border border-slate-200 bg-slate-50 p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-semibold text-slate-900">{entry.subject_name ?? entry.subject}</h3><p className="mt-1 text-xs text-slate-600">Section {entry.section_name ?? entry.section ?? "—"} · {entry.class_type ?? "Class"}</p></div><span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">Period {entry.period ?? entry.period_no}</span></div><div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-600"><span className="inline-flex items-center gap-1"><Clock3 size={13} />{formatTimeRange(entry)}</span><span className="inline-flex items-center gap-1"><MapPin size={13} />{entry.classroom ?? entry.room ?? "Room not set"}</span><span className="inline-flex items-center gap-1"><CalendarDays size={13} />{entry.date ?? date}</span></div></article>)}</div>
              ) : <EmptyState title="No classes to submit" description="The backend returned no scheduled classes for the selected date and duration." />}
            </div>
          </section>
        </div>
      </div>

      <ConfirmModal open={confirmOpen} title="Confirm planned absence" description="This records the selected periods as your absence and starts the substitution workflow." confirmLabel="Submit Absence" submitting={submitting} onConfirm={submit} onClose={() => setConfirmOpen(false)}>
        <p className="text-sm text-slate-700">{user?.name ?? "Your account"} · {date} · {periods.length} period(s) · {reason}</p>
      </ConfirmModal>
    </div>
  );
}
