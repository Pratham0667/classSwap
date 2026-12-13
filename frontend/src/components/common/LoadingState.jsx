export default function LoadingState({ label = "Loading..." }) {
  return <div className="p-6 text-sm text-slate-500" role="status">{label}</div>;
}
