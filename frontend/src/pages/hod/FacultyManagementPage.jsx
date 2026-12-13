import { useCallback, useEffect, useState } from "react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import { getHodWorkload } from "../../services/hodService.js";
import { extractList } from "../../utils/dataHelpers.js";

export default function FacultyManagementPage() {
  const [faculty, setFaculty] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getHodWorkload();
      setFaculty(extractList(data, ["workload", "faculty", "items", "data"]));
    } catch (loadError) {
      setFaculty([]);
      setError(loadError.message || "Unable to load faculty workload.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader title="Faculty & Workload" description="Live faculty assignments and missed-hour totals." />
        {error && <AlertBanner variant="warning" title="Data unavailable" message={error} className="mb-6" />}
        {loading ? <LoadingState label="Loading faculty workload..." /> : faculty.length ? (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Faculty</th><th className="px-4 py-3">Assigned Hours</th><th className="px-4 py-3">Missed Hours</th><th className="px-4 py-3">Pending Compensation</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{faculty.map((item) => <tr key={item.id}><td className="px-4 py-3 font-medium">{item.faculty_name}</td><td className="px-4 py-3">{item.assigned_hours}</td><td className="px-4 py-3">{item.missed_hours}</td><td className="px-4 py-3">{item.pending_compensation_hours}</td></tr>)}</tbody>
            </table>
          </div>
        ) : <EmptyState title="No faculty workload" description="No faculty records were returned." />}
      </div>
    </div>
  );
}
