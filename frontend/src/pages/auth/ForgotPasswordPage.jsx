import { useState } from "react";
import { ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../services/apiClient.js";

const cardClassName = "w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8";
const labelClassName = "mb-1.5 block text-sm font-medium text-slate-700";
const inputClassName = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-500 focus:ring-2 focus:ring-slate-100";
const buttonClassName = "inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-800 px-4 py-2.5 font-medium text-white transition hover:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [requestSent, setRequestSent] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setError("Enter your email address to continue.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Enter a valid email address.");
      return;
    }

    setError("");
    try {
      await apiRequest("/auth/password-reset/request", {
        method: "POST",
        body: JSON.stringify({ email: trimmedEmail }),
      });
      setRequestSent(true);
    } catch (requestError) {
      setError(requestError.message || "Unable to request a password reset.");
    }
  }

  return (
    <section className={cardClassName}>
      {requestSent ? (
        <div className="text-center">
          <span className="mx-auto mb-4 inline-flex rounded-full bg-slate-100 p-3 text-slate-700">
            <CheckCircle2 size={26} />
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Password reset requested</h1>
          <p role="status" className="mt-3 text-sm leading-6 text-slate-600">
            If the email is associated with an account, reset instructions have been sent.
          </p>
          <Link
            to="/login"
            className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-950"
          >
            <ArrowLeft size={16} />
            Back to Login
          </Link>
        </div>
      ) : (
        <>
          <div className="mb-6">
            <span className="mb-4 inline-flex rounded-xl bg-slate-100 p-2.5 text-slate-700">
              <Mail size={22} />
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Forgot password?</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Enter your account email to request a password reset.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label className={labelClassName} htmlFor="reset-email">Email address</label>
              <input
                id="reset-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setError("");
                }}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "reset-email-error" : undefined}
                className={inputClassName}
                placeholder="name@university.edu"
              />
            </div>

            {error && (
              <p id="reset-email-error" role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {error}
              </p>
            )}

            <button type="submit" className={buttonClassName}>
              Request Reset
            </button>
          </form>

          <Link
            to="/login"
            className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft size={16} />
            Back to Login
          </Link>
        </>
      )}
    </section>
  );
}
