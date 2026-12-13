import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          <Compass size={24} aria-hidden="true" />
        </div>
        <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">404 · Page Not Found</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">This page does not exist</h1>
        <p className="mt-2 text-sm text-slate-500">
          The page you requested may have moved or you may not have access to this route.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft size={15} aria-hidden="true" /> Go back
          </button>
          <Link
            to="/dashboard"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Return to dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}
