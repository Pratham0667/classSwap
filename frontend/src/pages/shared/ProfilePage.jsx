import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Download, KeyRound, Mail, ShieldCheck, UserRound } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { apiRequest } from "../../services/apiClient.js";

export default function ProfilePage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [profile, setProfile] = useState(user);
  const [warning, setWarning] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest("/me")
      .then((data) => {
        if (active && data) {
          setProfile(data);
          setWarning("");
        }
      })
      .catch(() => {
        if (active && user) {
          setWarning("Showing active session profile details; backend profile endpoint is unavailable.");
        }
      });

    return () => {
      active = false;
    };
  }, [user]);

  const current = profile ?? user ?? {};

  async function exportMyData() {
    setBusy(true);
    setActionError("");
    setActionMessage("");
    try {
      const data = await apiRequest("/me/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "classswap-my-data.json";
      link.click();
      URL.revokeObjectURL(url);
      setActionMessage("Your account export has been downloaded.");
    } catch (error) {
      setActionError(error.message || "Your account export could not be downloaded.");
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    setActionError("");
    setActionMessage("");
    if (newPassword !== confirmPassword) {
      setActionError("The new password and confirmation do not match.");
      return;
    }
    setBusy(true);
    try {
      await apiRequest("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });
      await logout();
      navigate("/login", { replace: true, state: { message: "Password changed. Sign in with your new password." } });
    } catch (error) {
      setActionError(error.message || "The password could not be changed.");
    } finally {
      setBusy(false);
    }
  }
  const details = [
    ["Full Name", current.name ?? "Signed-in user", UserRound],
    ["Email", current.email ?? "—", Mail],
    ["Role", current.role ? String(current.role).toUpperCase() : "—", ShieldCheck],
    ["Department", current.department_name ?? current.department ?? "—", Building2],
  ];

  if (current.role === "student") {
    details.push(
      ["Year / Semester", [current.year ? `Year ${current.year}` : null, current.semester ? `Sem ${current.semester}` : null].filter(Boolean).join(" · ") || "—", ShieldCheck],
      ["Section", current.section_name ?? current.section ?? "—", Building2],
    );
  }

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader title="Profile" description="View your authenticated account information and role scope." />

        {warning && <AlertBanner variant="info" message={warning} className="mb-6" />}
        {actionMessage && <AlertBanner variant="success" message={actionMessage} className="mb-4" />}
        {actionError && <AlertBanner variant="error" message={actionError} className="mb-4" />}

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-slate-900">Account Details</h2>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {details.map(([label, value, _Icon]) => (
              <div key={label} className="rounded-lg border border-slate-100 bg-slate-50 p-4">
                <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <_Icon size={14} aria-hidden="true" />
                  {label}
                </dt>
                <dd className="mt-1.5 text-sm font-semibold text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form onSubmit={changePassword} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900"><KeyRound size={17} /> Change password</h2>
            <p className="mt-1 text-sm text-slate-500">The backend will verify your current password and sign you out after the change.</p>
            <div className="mt-4 space-y-3">
              <label className="block text-sm font-medium text-slate-700">Current password<input type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
              <label className="block text-sm font-medium text-slate-700">New password<input type="password" autoComplete="new-password" minLength={12} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
              <label className="block text-sm font-medium text-slate-700">Confirm new password<input type="password" autoComplete="new-password" minLength={12} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
            </div>
            <button type="submit" disabled={busy} className="mt-4 rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-900 disabled:opacity-50">Change password</button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900"><Download size={17} /> Export account data</h2>
            <p className="mt-1 text-sm text-slate-500">Download the personal data returned by the backend, including your profile and related records.</p>
            <button type="button" onClick={exportMyData} disabled={busy} className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Download JSON export</button>
          </div>
        </section>
      </div>
    </div>
  );
}
