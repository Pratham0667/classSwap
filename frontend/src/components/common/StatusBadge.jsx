import { AlertTriangle, CheckCircle2, Clock3, Info, XCircle } from "lucide-react";

const STATUS_CONFIG = {
  pending: { cls: "bg-amber-50 text-amber-800 border-amber-200", Icon: Clock3 },
  awaiting_substitute: { cls: "bg-amber-50 text-amber-800 border-amber-200", Icon: Clock3 },
  awaiting_approval: { cls: "bg-blue-50 text-blue-800 border-blue-200", Icon: Clock3 },
  unassigned: { cls: "bg-amber-50 text-amber-800 border-amber-200", Icon: AlertTriangle },
  scheduled: { cls: "bg-blue-50 text-blue-800 border-blue-200", Icon: Info },
  // Accepted by faculty != Approved by HOD; keep visually distinct.
  accepted: { cls: "bg-indigo-50 text-indigo-800 border-indigo-200", Icon: CheckCircle2 },
  approved: { cls: "bg-emerald-50 text-emerald-800 border-emerald-200", Icon: CheckCircle2 },
  covered: { cls: "bg-emerald-50 text-emerald-800 border-emerald-200", Icon: CheckCircle2 },
  completed: { cls: "bg-emerald-50 text-emerald-800 border-emerald-200", Icon: CheckCircle2 },
  verified: { cls: "bg-emerald-50 text-emerald-800 border-emerald-200", Icon: CheckCircle2 },
  compensated: { cls: "bg-emerald-50 text-emerald-800 border-emerald-200", Icon: CheckCircle2 },
  adjusted: { cls: "bg-amber-50 text-amber-800 border-amber-200", Icon: AlertTriangle },
  substituted: { cls: "bg-blue-50 text-blue-800 border-blue-200", Icon: Info },
  rejected: { cls: "bg-rose-50 text-rose-800 border-rose-200", Icon: XCircle },
  declined: { cls: "bg-rose-50 text-rose-800 border-rose-200", Icon: XCircle },
  failed: { cls: "bg-rose-50 text-rose-800 border-rose-200", Icon: XCircle },
  emergency: { cls: "bg-rose-50 text-rose-800 border-rose-200", Icon: AlertTriangle },
  cancelled: { cls: "bg-slate-100 text-slate-700 border-slate-200", Icon: XCircle },
};

export default function StatusBadge({ status = "pending", label }) {
  const normalized = String(status || "pending").toLowerCase().replace(/\s+/g, "_");
  const config = STATUS_CONFIG[normalized] ?? {
    cls: "bg-slate-100 text-slate-700 border-slate-200",
    Icon: Info,
  };
  const { cls, Icon } = config;
  const text = label ?? String(status).replace(/_/g, " ");

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${cls}`}>
      <Icon size={12} aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}
