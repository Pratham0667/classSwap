import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, CheckCircle2, ChevronRight, RefreshCw } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getAuthorizedDepartments, selectDepartment } from "../../services/departmentService.js";
import { extractList } from "../../utils/dataHelpers.js";

function homeRouteForRole(role) {
  if (role === "super_admin") return "/admin";
  if (role === "dean") return "/dean";
  if (role === "hod") return "/hod";
  if (role === "faculty") return "/faculty";
  if (role === "student") return "/student";
  return "/dashboard";
}

export default function DepartmentSelectPage() {
  const navigate = useNavigate();
  const { user, departments: cachedDepartments, selectedDepartment, setDepartments, setSelectedDepartment } = useAuth();

  const [departments, setLocalDepartments] = useState(cachedDepartments);
  const [loading, setLoading] = useState(true);
  const [selectingId, setSelectingId] = useState(null);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  const loadDepartments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getAuthorizedDepartments();
      const list = extractList(data, ["departments", "items", "data"]);
      setLocalDepartments(list);
      setDepartments(list);
      if (list.length === 1 && !selectedDepartment) {
        setSelectedDepartment(list[0]);
      }
    } catch (err) {
      setError(err.message || "Unable to load authorised departments from the backend.");
      setLocalDepartments(cachedDepartments);
    } finally {
      setLoading(false);
    }
  }, [cachedDepartments, selectedDepartment, setDepartments, setSelectedDepartment]);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  async function handleSelect(department) {
    const id = department.id ?? department.department_id;
    if (!id || selectingId) return;
    setSelectingId(id);
    setActionError("");
    try {
      const response = await selectDepartment(id);
      const validated = response?.department ?? department;
      setSelectedDepartment(validated);
      navigate(homeRouteForRole(user?.role));
    } catch (err) {
      setActionError(err.message || "Backend could not validate department selection.");
    } finally {
      setSelectingId(null);
    }
  }

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader
          title="Select Department"
          description="Choose an authorised department context for your session. Access is validated by the backend on every request."
          action={
            <button
              type="button"
              onClick={loadDepartments}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
            >
              <RefreshCw size={16} aria-hidden="true" /> Refresh
            </button>
          }
        />

        {error && (
          <AlertBanner
            variant="warning"
            title="Department availability"
            message={error}
            onRetry={loadDepartments}
            className="mb-6"
          />
        )}

        {actionError && (
          <AlertBanner variant="error" title="Selection rejected" message={actionError} className="mb-6" />
        )}

        {loading ? (
          <LoadingState label="Loading authorised departments..." />
        ) : departments.length ? (
          <div className="space-y-4">
            {departments.length === 1 && (
              <AlertBanner
                variant="info"
                title="Single authorised department"
                message="Your account is assigned to one department. It is automatically selected for this session."
              />
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {departments.map((department, index) => {
                const id = department.id ?? department.department_id ?? index;
                const name = department.name ?? department.department_name ?? "Department";
                const activeId = selectedDepartment?.id ?? selectedDepartment?.department_id;
                const isSelected = activeId != null && String(activeId) === String(id);
                const busy = selectingId === id;

                return (
                  <button
                    key={id}
                    type="button"
                    disabled={Boolean(selectingId)}
                    onClick={() => handleSelect(department)}
                    className={`group flex flex-col justify-between rounded-xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-60 ${
                      isSelected ? "border-indigo-500 ring-1 ring-indigo-500" : "border-slate-200 hover:border-blue-200"
                    }`}
                  >
                    <div className="flex w-full items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="rounded-lg bg-blue-50 p-2.5 text-blue-600">
                          <Building2 size={20} aria-hidden="true" />
                        </span>
                        <div>
                          <h2 className="font-semibold text-slate-900">{name}</h2>
                          {department.code && (
                            <p className="mt-0.5 text-xs font-medium uppercase tracking-wide text-slate-500">
                              {department.code}
                            </p>
                          )}
                        </div>
                      </div>
                      {isSelected && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                          <CheckCircle2 size={13} aria-hidden="true" /> Selected
                        </span>
                      )}
                    </div>

                    <div className="mt-4 flex w-full items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                      <span>
                        {[
                          department.faculty_count != null ? `${department.faculty_count} faculty` : null,
                          department.section_count != null ? `${department.section_count} sections` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Authorised scope"}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
                        {busy ? "Switching..." : "Use department"} <ChevronRight size={14} aria-hidden="true" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <EmptyState
            icon={Building2}
            title="No departments available"
            description="No authorised departments were returned for your account. Contact your administrator if this is unexpected."
            action={
              <button
                type="button"
                onClick={() => navigate(homeRouteForRole(user?.role))}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Return to dashboard
              </button>
            }
          />
        )}
      </div>
    </div>
  );
}
