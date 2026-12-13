export default function EmptyState({
  title = "Nothing to show",
  description = "There is no data available.",
  icon: _Icon,
  action,
}) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
      {_Icon && (
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <_Icon size={20} aria-hidden="true" />
        </div>
      )}
      <h2 className="font-semibold text-slate-800">{title}</h2>
      <p className="mt-1 text-sm text-slate-500">{description}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
