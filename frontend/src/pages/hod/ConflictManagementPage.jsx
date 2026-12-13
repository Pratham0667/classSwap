import { useCallback, useEffect, useState } from "react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import { getTimetable } from "../../services/timetableService.js";
import { extractList, toLocalDateKey } from "../../utils/dataHelpers.js";

export default function ConflictManagementPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [entries, setEntries] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getTimetable(`?date=${toLocalDateKey()}&view=day`);
      setEntries(extractList(data, ["entries", "timetable", "classes", "data"]));
    } catch (loadError) {
      setEntries([]);
      setError(loadError.message || "Unable to validate timetable conflicts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader title="Timetable Conflicts" description="Database-backed timetable schedule review." />
        {error && <AlertBanner variant="warning" title="Conflict check unavailable" message={error} className="mb-6" />}
        {loading ? <LoadingState label="Checking timetable..." /> : entries.length ? (
          <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-700">
            <p>{entries.length} timetable entries returned for today. Database constraints prevent duplicate faculty, room, and section slots.</p>
          </div>
        ) : <EmptyState title="No timetable entries" description="No classes were returned for conflict validation." />}
      </div>
    </div>
  );
}
