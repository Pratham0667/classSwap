import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Check, RefreshCw, X } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader.jsx";
import AlertBanner from "../../components/common/AlertBanner.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { apiRequest } from "../../services/apiClient.js";
import {
  decideLeaveRequest,
  getLeaveRequests,
  submitLeaveRequest,
  withdrawLeaveRequest,
} from "../../services/adminService.js";
import { getMyAbsences } from "../../services/absenceService.js";
import { extractList, toLocalDateKey } from "../../utils/dataHelpers.js";

function groupAbsences(records) {
  const grouped = new Map();
  for (const row of records) {
    const group = grouped.get(row.date) ?? { date: row.date, reason: row.reason, periods: [] };
    group.periods.push(Number(row.period ?? row.period_no));
    grouped.set(row.date, group);
  }
  return new Map([...grouped].map(([date, row]) => [date, {
    ...row,
    periods: [...new Set(row.periods)].sort((left, right) => left - right),
  }]));
}

function LeaveRequestCard({ request, isRequester, isApprover, busyId, decisionReason, onReasonChange, onDecision, onWithdraw }) {
  const busy = busyId === request.id;
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900">{request.date}</h3>
          <p className="mt-1 text-sm text-slate-700">{request.reason}</p>
          <p className="mt-2 text-xs text-slate-500">
            Requested by <strong>{request.requester_name ?? "Faculty"}</strong>
            {" · "}Assigned to <strong>{request.approver_name ?? "Approver"}</strong>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {request.status === "pending" ? "Submitted" : `${request.status[0].toUpperCase()}${request.status.slice(1)}`} {request.created_at ? new Date(request.created_at).toLocaleString() : ""}
          </p>
          {request.decision_reason && <p className="mt-2 rounded-lg bg-slate-50 p-2 text-sm text-slate-600">Decision note: {request.decision_reason}</p>}
          {request.status === "approved" && <p className="mt-2 text-xs text-emerald-700">Approved; {request.absences_created} scheduled class absence(s) recorded.</p>}
        </div>
        <StatusBadge status={request.status} />
      </div>

      {isApprover && request.can_decide && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <label className="block text-xs font-semibold text-slate-600">
            Decision note (required when rejecting)
            <input
              value={decisionReason}
              onChange={(event) => onReasonChange(event.target.value)}
              maxLength={255}
              placeholder="Add a reason for the decision"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => onDecision(request, "approved")} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"><Check size={15} /> Approve</button>
            <button type="button" disabled={busy || !decisionReason.trim()} onClick={() => onDecision(request, "rejected")} className="inline-flex items-center gap-2 rounded-lg border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-700 disabled:opacity-50"><X size={15} /> Reject</button>
          </div>
        </div>
      )}
      {isRequester && request.can_cancel && (
        <button type="button" disabled={busy} onClick={() => onWithdraw(request)} className="mt-3 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">Withdraw request</button>
      )}
    </article>
  );
}

export default function LeavePage() {
  const { user } = useAuth();
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [requests, setRequests] = useState([]);
  const [records, setRecords] = useState([]);
  const [decisionReasons, setDecisionReasons] = useState({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [requestData, absenceData, accountData] = await Promise.all([
        getLeaveRequests(),
        getMyAbsences(),
        apiRequest("/me/export"),
      ]);
      const rows = extractList(requestData, ["requests", "items", "data"]);
      setRequests(rows);
      const ownRequests = rows.filter((item) => item.requester_id === user?.id);
      const absenceGroups = groupAbsences(extractList(absenceData, ["absences", "items", "data"]));
      const requestDates = new Set(ownRequests.map((item) => item.date));
      const history = ownRequests.map((item) => ({
        ...item,
        periods: absenceGroups.get(item.date)?.periods ?? [],
      }));

      for (const leave of accountData?.leaves ?? []) {
        const leaveDate = String(leave.date ?? "");
        if (!leaveDate || requestDates.has(leaveDate)) continue;
        history.push({
          ...absenceGroups.get(leaveDate),
          id: `legacy-${leaveDate}`,
          date: leaveDate,
          reason: absenceGroups.get(leaveDate)?.reason ?? "Whole-day leave",
          periods: absenceGroups.get(leaveDate)?.periods ?? [],
          status: "approved",
          requester_name: user?.name,
          approver_name: "Approved before leave requests were enabled",
          absences_created: absenceGroups.get(leaveDate)?.periods.length ?? 0,
        });
      }
      for (const event of accountData?.audit_events ?? []) {
        if (event.action !== "leave.cancelled") continue;
        const match = String(event.target ?? "").match(/\bon (\d{4}-\d{2}-\d{2})\b/);
        if (!match || requestDates.has(match[1]) || history.some((item) => item.date === match[1])) continue;
        history.push({ id: `cancelled-${match[1]}`, date: match[1], reason: "Whole-day leave", periods: [], status: "cancelled" });
      }
      setRecords(history.sort((left, right) => right.date.localeCompare(left.date)));
    } catch (loadError) {
      setError(loadError.message || "Leave requests could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.name]);

  useEffect(() => { load(); }, [load]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const request = await submitLeaveRequest({ date, reason: reason.trim() });
      setMessage(`Your leave request was sent to ${request.approver_name}. No timetable absence is created until it is approved.`);
      setDate("");
      setReason("");
      await load();
    } catch (requestError) {
      setError(requestError.message || "Leave request could not be submitted.");
    } finally {
      setBusy(false);
    }
  }

  async function decide(request, decision) {
    setBusyId(request.id);
    setError("");
    setMessage("");
    try {
      await decideLeaveRequest(request.id, decision, decisionReasons[request.id] ?? "");
      setMessage(`Leave request ${decision}. The requester has been notified.`);
      setDecisionReasons((current) => ({ ...current, [request.id]: "" }));
      await load();
    } catch (decisionError) {
      setError(decisionError.message || "The leave decision could not be saved.");
    } finally {
      setBusyId(null);
    }
  }

  async function withdraw(request) {
    setBusyId(request.id);
    setError("");
    try {
      await withdrawLeaveRequest(request.id);
      setMessage("Leave request withdrawn.");
      await load();
    } catch (withdrawError) {
      setError(withdrawError.message || "The request could not be withdrawn.");
    } finally {
      setBusyId(null);
    }
  }

  const assigned = requests.filter((request) => request.approver_id === user?.id);
  const departmentRequests = requests.filter((request) =>
    user?.role === "hod"
    && request.department === user.department
    && request.approver_id !== user.id
    && request.requester_id !== user.id,
  );

  return (
    <div className="min-h-full bg-slate-50">
      <div className="mx-auto w-full max-w-[1100px] p-4 sm:p-6 lg:p-8">
        <PageHeader title="Leave Requests" description="Submit leave for approval, track decisions, and review requests assigned to you." />
        {error && <AlertBanner variant="error" title="Leave request issue" message={error} className="mb-4" />}
        {message && <AlertBanner variant="success" message={message} className="mb-4" />}

        <form onSubmit={submit} className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-semibold text-slate-900"><CalendarDays size={17} /> Request whole-day leave</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
            <label className="block text-sm font-medium text-slate-700">Date<input type="date" required min={toLocalDateKey()} value={date} onChange={(event) => setDate(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
            <label className="block text-sm font-medium text-slate-700">Reason<input required maxLength={255} value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Reason for leave" /></label>
            <button type="submit" disabled={busy} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Submitting..." : "Submit for approval"}</button>
          </div>
          <p className="mt-3 text-xs text-slate-500">The assigned department approver is shown on the request. Timetable absences are created only after approval.</p>
        </form>

        {loading ? <LoadingState label="Loading leave requests..." /> : (
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="font-semibold text-slate-900">Requests assigned to me</h2><p className="mt-1 text-sm text-slate-500">Requests routed to you for a decision.</p></div><button type="button" onClick={load} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700"><RefreshCw size={14} /> Refresh</button></div>
              {assigned.length ? <div className="space-y-3">{assigned.map((request) => <LeaveRequestCard key={request.id} request={request} isApprover onDecision={decide} busyId={busyId} decisionReason={decisionReasons[request.id] ?? ""} onReasonChange={(value) => setDecisionReasons((current) => ({ ...current, [request.id]: value }))} />)}</div> : <EmptyState title="No assigned leave requests" description="Requests routed to you will appear here." />}
            </section>
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 font-semibold text-slate-900">My requests and leave history</h2>
              {records.length ? <div className="space-y-3">{records.map((request) => <LeaveRequestCard key={`${request.id}-${request.status}`} request={request} isRequester={request.requester_id === user?.id} onWithdraw={withdraw} busyId={busyId} />)}</div> : <EmptyState title="No leave history" description="Submitted requests and approved leave will appear here." />}
            </section>
            {user?.role === "hod" && <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
              <h2 className="mb-4 font-semibold text-slate-900">Department leave request activity</h2>
              {departmentRequests.length ? <div className="grid gap-3 md:grid-cols-2">{departmentRequests.map((request) => <LeaveRequestCard key={request.id} request={request} busyId={busyId} />)}</div> : <EmptyState title="No other department requests" description="Leave requests from your department will appear here." />}
            </section>}
          </div>
        )}
      </div>
    </div>
  );
}
