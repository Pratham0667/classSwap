import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FileUp, KeyRound, Plus, RefreshCw, Save, ShieldCheck, Trash2 } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  cancelLeave,
  createLeave,
  anonymizeUser,
  enableTotp,
  forceLogoutUser,
  getActingAdmin,
  getAdminChain,
  importTimetable,
  setupTotp,
  updateAdminChain,
  verifyTotp,
} from "../../services/adminService.js";

export default function AdminToolsPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "super_admin";
  const [department, setDepartment] = useState(user?.department ?? "");
  const [actingAdmin, setActingAdmin] = useState(null);
  const [chain, setChain] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [totpSetup, setTotpSetup] = useState(null);
  const [totpCode, setTotpCode] = useState("");
  const [backupCodes, setBackupCodes] = useState([]);
  const [csvFile, setCsvFile] = useState(null);
  const [leaveDate, setLeaveDate] = useState("");
  const [leaveReason, setLeaveReason] = useState("");
  const [cancelDate, setCancelDate] = useState("");
  const [targetUserId, setTargetUserId] = useState("");

  const loadActingAdmin = useCallback(async () => {
    setError("");
    try {
      setActingAdmin(await getActingAdmin(department || undefined));
    } catch (loadError) {
      setError(loadError.message || "Unable to load the acting administrator.");
    }
  }, [department]);

  const loadChain = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getAdminChain(department || undefined);
      setChain(Array.isArray(data?.entries) ? data.entries.map(({ position, email }) => ({ position, email })) : []);
    } catch (loadError) {
      setError(loadError.message || "Admin chain is unavailable. Verify administrator MFA, then retry.");
    } finally {
      setLoading(false);
    }
  }, [department]);

  useEffect(() => { loadActingAdmin(); }, [loadActingAdmin]);

  function updateEntry(index, field, value) {
    setChain((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item));
  }

  async function saveChain(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = await updateAdminChain({ department, entries: chain });
      setChain(Array.isArray(data?.entries) ? data.entries.map(({ position, email }) => ({ position, email })) : chain);
      setMessage("Admin chain updated.");
    } catch (saveError) {
      setError(saveError.message || "The admin chain could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  async function startTotpSetup() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      setTotpSetup(await setupTotp());
      setMessage("Add the displayed secret to your authenticator app, then enable two-factor authentication.");
    } catch (setupError) {
      setError(setupError.message || "Two-factor setup could not be started.");
    } finally {
      setBusy(false);
    }
  }

  async function activateTotp() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await enableTotp(totpCode.trim());
      setBackupCodes(result?.backup_codes ?? []);
      setMessage("Two-factor authentication is enabled. Save your backup codes before leaving this page.");
    } catch (enableError) {
      setError(enableError.message || "The two-factor code was rejected.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyAdminSession() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await verifyTotp(totpCode.trim());
      setMessage("Administrator session verified. You can now load or update the admin chain.");
      await loadChain();
    } catch (verifyError) {
      setError(verifyError.message || "The administrator verification code was rejected.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadTimetable(event) {
    event.preventDefault();
    if (!csvFile) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await importTimetable(csvFile);
      setMessage(`Imported ${result?.imported_rows ?? 0} timetable rows.`);
      setCsvFile(null);
      event.currentTarget.reset();
    } catch (uploadError) {
      const detail = uploadError.message || "The timetable CSV could not be imported.";
      setError(detail);
    } finally {
      setBusy(false);
    }
  }

  async function submitLeave(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await createLeave({ date: leaveDate, reason: leaveReason.trim() });
      setMessage(`Leave recorded for ${result?.date ?? leaveDate}; ${result?.absences_created ?? 0} scheduled absence(s) were created.`);
      setLeaveReason("");
    } catch (leaveError) {
      setError(leaveError.message || "Leave could not be recorded.");
    } finally {
      setBusy(false);
    }
  }

  async function removeLeave(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await cancelLeave(cancelDate);
      setMessage(`Leave for ${cancelDate} was cancelled.`);
      setCancelDate("");
    } catch (leaveError) {
      setError(leaveError.message || "Leave could not be cancelled.");
    } finally {
      setBusy(false);
    }
  }

  async function runUserAction(action) {
    const userId = Number(targetUserId);
    if (!Number.isInteger(userId) || userId <= 0) {
      setError("Enter a valid positive user ID.");
      return;
    }
    const destructive = action === "anonymize";
    const prompt = destructive
      ? `Anonymize user ${userId}? This permanently transforms their personal data.`
      : `Force user ${userId} to sign out of every active session?`;
    if (!window.confirm(prompt)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (destructive) await anonymizeUser(userId);
      else await forceLogoutUser(userId);
      setMessage(destructive ? `User ${userId} was anonymized.` : `User ${userId} was signed out.`);
      setTargetUserId("");
    } catch (actionError) {
      setError(actionError.message || "The user action could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <PageHeader title="Administrator Tools" description="Connected to the backend admin, timetable import, TOTP, and leave endpoints." />
        {error && <AlertBanner variant="error" message={error} className="mb-4" />}
        {message && <AlertBanner variant="success" message={message} className="mb-4" />}

        <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-64 flex-1 text-sm font-medium text-slate-700">Department
              <input value={department} onChange={(event) => setDepartment(event.target.value)} maxLength={120} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Department name" />
            </label>
            <button type="button" onClick={loadActingAdmin} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700"><RefreshCw size={15} /> Refresh acting admin</button>
          </div>
          {actingAdmin && <p className="mt-4 text-sm text-slate-700"><strong>Acting administrator:</strong> {actingAdmin.name} ({actingAdmin.email}) · {actingAdmin.position} · {actingAdmin.department}</p>}
        </section>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900"><ShieldCheck size={17} /> Two-factor authentication</h2>
            <p className="mt-1 text-sm text-slate-500">The same TOTP endpoints protect administrator-only changes.</p>
            <button type="button" onClick={startTotpSetup} disabled={busy} className="mt-4 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700">Start setup</button>
            {totpSetup && <div className="mt-3 break-all rounded-lg bg-slate-50 p-3 text-xs text-slate-700"><p><strong>Secret:</strong> {totpSetup.secret}</p><p className="mt-2"><strong>Provisioning URI:</strong> {totpSetup.provisioning_uri}</p></div>}
            <label className="mt-4 block text-sm font-medium text-slate-700">Authenticator code or backup code<input value={totpCode} onChange={(event) => setTotpCode(event.target.value)} autoComplete="one-time-code" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
            <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={activateTotp} disabled={busy || !totpSetup || !totpCode.trim()} className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Enable 2FA</button><button type="button" onClick={verifyAdminSession} disabled={busy || !totpCode.trim()} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50">Verify admin session</button></div>
            {backupCodes.length > 0 && <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3"><h3 className="text-sm font-semibold text-amber-900">Save these backup codes</h3><ul className="mt-2 grid grid-cols-2 gap-1 font-mono text-xs text-amber-900">{backupCodes.map((code) => <li key={code}>{code}</li>)}</ul></div>}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold text-slate-900">Administrator chain</h2><p className="mt-1 text-sm text-slate-500">Reading and saving this chain requires verified admin MFA.</p></div><button type="button" onClick={loadChain} disabled={busy || loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700"><RefreshCw size={15} /> Load</button></div>
            {loading ? <div className="mt-4"><LoadingState label="Loading admin chain..." /></div> : <form onSubmit={saveChain} className="mt-4 space-y-3">
              {chain.map((entry, index) => <div key={`${entry.position}-${index}`} className="grid grid-cols-[1fr_1.4fr_auto] gap-2"><input aria-label="Position" value={entry.position} maxLength={80} disabled={!isSuperAdmin} onChange={(event) => updateEntry(index, "position", event.target.value)} className="min-w-0 rounded-lg border border-slate-300 px-2 py-2 text-sm disabled:bg-slate-50" /><input aria-label="Administrator email" type="email" value={entry.email} disabled={!isSuperAdmin} onChange={(event) => updateEntry(index, "email", event.target.value)} className="min-w-0 rounded-lg border border-slate-300 px-2 py-2 text-sm disabled:bg-slate-50" />{isSuperAdmin && <button type="button" aria-label="Remove chain entry" onClick={() => setChain((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="rounded-lg border border-rose-200 px-2 text-rose-700"><Trash2 size={15} /></button>}</div>)}
              <div className="flex flex-wrap gap-2">{isSuperAdmin && <><button type="button" onClick={() => setChain((current) => [...current, { position: "", email: "" }])} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"><Plus size={15} /> Add position</button><button type="submit" disabled={busy || !department || chain.some((entry) => !entry.position.trim() || !entry.email.trim())} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"><Save size={15} /> Save chain</button></>}</div>
            </form>}
          </section>

          {isSuperAdmin && <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">Timetable CSV import</h2><p className="mt-1 text-sm text-slate-500">The backend accepts CSV files up to 2 MB. Super-admin access is required.</p>
            <form onSubmit={uploadTimetable} className="mt-4 flex flex-wrap items-center gap-3"><input type="file" accept=".csv,text/csv" required onChange={(event) => setCsvFile(event.target.files?.[0] ?? null)} className="min-w-0 flex-1 text-sm" /><button type="submit" disabled={busy || !csvFile} className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"><FileUp size={15} /> Import CSV</button></form>
          </section>}

          {isSuperAdmin && <section className="rounded-xl border border-rose-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">User session and privacy actions</h2><p className="mt-1 text-sm text-slate-500">These backend actions require super-admin access and verified MFA. Anonymization permanently changes user data.</p>
            <div className="mt-4 flex flex-wrap gap-3"><label className="min-w-48 flex-1 text-sm font-medium text-slate-700">User ID<input type="number" min="1" step="1" required value={targetUserId} onChange={(event) => setTargetUserId(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" /></label><div className="flex items-end gap-2"><button type="button" disabled={busy || !targetUserId} onClick={() => runUserAction("logout")} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">Force logout</button><button type="button" disabled={busy || !targetUserId} onClick={() => runUserAction("anonymize")} className="rounded-lg bg-rose-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Anonymize</button></div></div>
          </section>}

          {isSuperAdmin ? <section className="rounded-xl border border-amber-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">Emergency leave override</h2><p className="mt-1 text-sm text-slate-500">This administrative override records leave immediately. Faculty and HODs should submit requests through Leave Requests for approval.</p>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <form onSubmit={submitLeave} className="space-y-3"><label className="block text-sm font-medium text-slate-700">Date<input type="date" required value={leaveDate} onChange={(event) => setLeaveDate(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" /></label><label className="block text-sm font-medium text-slate-700">Reason<input required maxLength={255} value={leaveReason} onChange={(event) => setLeaveReason(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" /></label><button type="submit" disabled={busy} className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Record leave</button></form>
              <form onSubmit={removeLeave} className="space-y-3"><label className="block text-sm font-medium text-slate-700">Leave date to cancel<input type="date" required value={cancelDate} onChange={(event) => setCancelDate(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" /></label><button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-700 disabled:opacity-50"><Trash2 size={15} /> Cancel leave</button></form>
            </div>
          </section> : <section className="rounded-xl border border-indigo-200 bg-indigo-50 p-5"><h2 className="font-semibold text-slate-900">Leave approval</h2><p className="mt-1 text-sm text-slate-600">Submit leave requests and review requests assigned to you from the Leave Requests page.</p><Link to="/leave" className="mt-3 inline-flex rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white">Open leave requests</Link></section>}
        </div>
      </div>
    </div>
  );
}
