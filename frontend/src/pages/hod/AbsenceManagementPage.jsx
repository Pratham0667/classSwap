import { useCallback, useEffect, useState } from "react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import { getHodAbsences } from "../../services/hodService.js";
import { getFreeRoomsForAbsence } from "../../services/requestService.js";
import { extractList, toLocalDateKey } from "../../utils/dataHelpers.js";

export default function AbsenceManagementPage() {
  const [date, setDate] = useState(toLocalDateKey());
  const [absences, setAbsences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [freeRoomsByAbsence, setFreeRoomsByAbsence] = useState({});
  const [roomLoadingId, setRoomLoadingId] = useState(null);
  const [roomError, setRoomError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getHodAbsences({ date });
      setAbsences(extractList(data, ["absences", "items", "data"]));
    } catch (loadError) {
      setAbsences([]);
      setError(loadError.message || "Unable to load faculty absences.");
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => { load(); }, [load]);

  async function loadFreeRooms(absenceId) {
    setRoomLoadingId(absenceId);
    setRoomError("");
    try {
      const rooms = await getFreeRoomsForAbsence(absenceId);
      setFreeRoomsByAbsence((current) => ({ ...current, [absenceId]: Array.isArray(rooms) ? rooms : [] }));
    } catch (loadError) {
      setRoomError(loadError.message || "Available rooms could not be loaded.");
    } finally {
      setRoomLoadingId(null);
    }
  }

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader title="Faculty Absence Review" description="Live department absence records and coverage status." />
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Date
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm normal-case" />
          </label>
        </div>
        {error && <AlertBanner variant="warning" title="Absences unavailable" message={error} className="mb-6" />}
        {loading ? <LoadingState label="Loading absences..." /> : absences.length ? (
          <div className="space-y-3">{absences.map((absence) => (
            <article key={absence.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-slate-900">{absence.faculty_name}</h2><p className="mt-1 text-xs text-slate-500">{absence.subject_name} · Period {absence.period} · {absence.date}</p><p className="mt-2 text-sm text-slate-700">{absence.reason}</p></div><StatusBadge status={absence.status} /></div>
              <button type="button" onClick={() => loadFreeRooms(absence.id)} disabled={roomLoadingId !== null} className="mt-4 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">{roomLoadingId === absence.id ? "Checking rooms..." : "Check available rooms"}</button>
              {roomError && roomLoadingId === null && <p role="alert" className="mt-2 text-xs text-rose-700">{roomError}</p>}
              {Object.hasOwn(freeRoomsByAbsence, absence.id) && <div className="mt-3 rounded-lg bg-slate-50 p-3"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Free rooms for this period</p>{freeRoomsByAbsence[absence.id].length ? <ul className="mt-2 flex flex-wrap gap-2">{freeRoomsByAbsence[absence.id].map((room) => <li key={room.id} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700">{room.name} · {room.type} · capacity {room.capacity}</li>)}</ul> : <p className="mt-2 text-sm text-slate-500">No compatible free rooms were returned.</p>}</div>}
            </article>
          ))}</div>
        ) : <EmptyState title="No faculty absences" description="No absence records were returned for the selected date." />}
      </div>
    </div>
  );
}
